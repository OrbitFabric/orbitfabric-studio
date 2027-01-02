"""WebView2 observation on an isolated CI account, using real Studio IPC."""
import json
import os
import subprocess
import time
from urllib.request import urlopen
import websocket


class WebView:
    def __init__(self, binary, root, profile='webview'):
        self.binary = binary
        self.env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=str(root / profile),
                        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9231 --remote-debugging-address=127.0.0.1')
        self.serial = 0

    def send(self, command, **params):
        self.serial += 1
        self.socket.send(json.dumps(dict(id=self.serial, method=command, params=params)))
        while True:
            msg = json.loads(self.socket.recv())
            if msg.get('id') == self.serial:
                if 'error' in msg:
                    raise RuntimeError(msg['error'])
                return msg['result']

    def request(self, method, path, body=None):
        if path == '/session':
            self.app = subprocess.Popen([self.binary], env=self.env)
            for _ in range(120):
                try:
                    with urlopen('http://127.0.0.1:9231/json/list', timeout=2) as response:
                        page = next(v for v in json.load(response) if v['type'] == 'page'
                                    and v['url'].startswith('http://tauri.localhost/'))
                    self.socket = websocket.create_connection(page['webSocketDebuggerUrl'],
                                                               timeout=60, suppress_origin=True)
                    print('WebView2', self.send('Browser.getVersion'), page['url'])
                    return {'sessionId': 'studio'}
                except (OSError, StopIteration):
                    time.sleep(.5)
            self.app.terminate()
            raise RuntimeError('No Studio WebView2 page')
        if method == 'DELETE':
            self.socket.close()
            self.app.terminate()
            self.app.wait(timeout=15)
        elif path.endswith('/execute/sync'):
            expression = '(function(){' + body['script'] + '}).apply(null,' + json.dumps(body['args']) + ')'
            value = self.send('Runtime.evaluate', expression=expression, returnByValue=True)
            if 'exceptionDetails' in value:
                raise RuntimeError(value)
            return value['result'].get('value')
        elif path.endswith('/screenshot'):
            return self.send('Page.captureScreenshot')['data']
        elif path.endswith('/refresh'):
            self.send('Page.reload')
            time.sleep(2)
        elif path.endswith('/window/rect'):
            self.send('Emulation.setDeviceMetricsOverride', width=body['width'], height=body['height'],
                      deviceScaleFactor=1, mobile=False)
        else:
            raise ValueError(path)

    def select_file(self, file):
        """Drive only the Studio process's native open dialog on the CI desktop."""
        import win32gui as gui
        import win32process
        assert file.is_file() and file.is_absolute()
        titles = {'Load exact Integration Result', 'Locate identical Result',
                  'Load retained Evidence Set', 'Locate identical manifest'}
        def dialog(hwnd, found):
            if (gui.IsWindowVisible(hwnd) and gui.GetClassName(hwnd) == '#32770'
                and win32process.GetWindowThreadProcessId(hwnd)[1] == self.app.pid):
                found.append((hwnd, gui.GetWindowText(hwnd)))
            return True

        def edit(hwnd, found):
            if gui.IsWindowVisible(hwnd) and gui.GetClassName(hwnd) == 'Edit':
                found.append(hwnd)
            return True

        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            dialogs = []
            gui.EnumWindows(dialog, dialogs)
            handles = [h for h, title in dialogs if title in titles]
            if handles:
                hwnd, = handles
                fields = []
                gui.EnumChildWindows(hwnd, edit, fields)
                if fields:
                    field, = fields
                    assert gui.SendMessage(field, 0x000c, 0, str(file))  # WM_SETTEXT
                    gui.PostMessage(hwnd, 0x0111, 1, 0)  # WM_COMMAND / IDOK
                    while gui.IsWindowVisible(hwnd) and time.monotonic() < deadline:
                        time.sleep(.1)
                    assert not gui.IsWindowVisible(hwnd), (dialogs, file)
                    print('Native picker closed', dialogs, file)
                    return
            time.sleep(.1)
        raise RuntimeError(('Native picker unavailable', dialogs, file))
