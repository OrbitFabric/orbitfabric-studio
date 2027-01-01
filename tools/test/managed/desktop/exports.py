import re,struct,math
def export(label,focus=None):
    if os.name == 'nt': return
    if out.name.startswith('ordinary') and label not in ('mission','cosmos-result','empty-evidence','retained'):return
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    time.sleep(2.5 if label=='mission' else .65)
    js("""
    const q='.studio-main-surface .studio-capture-surface', root=document.querySelector(q);
    if(arguments[0]) root.querySelector(arguments[0])?.focus({preventScroll:true});
    window.r1focus=document.activeElement;
    window.r1boxes=(r)=>{
      let el=[r,...r.querySelectorAll('*')], base=r.getBoundingClientRect();
      let box=e=>{let b=e.getBoundingClientRect();return [e.localName+' '+e.classList,b.x-base.x,b.y-base.y,b.width,b.height,e.scrollWidth,e.scrollHeight,b.bottom-base.y]};
      let boxes=el.map(box).filter(x=>x[3]||x[4]).sort((a,b)=>b[7]-a[7]);
      let lines=el.filter(e=>e.matches('button, .family-label')&&e.offsetWidth&&/Return to Integration Result|Retry exact Result|Independent Result identities/.test(e.innerText)).map(e=>[e.innerText,getComputedStyle(e).whiteSpace,box(e)]);
      let pre=[...r.querySelectorAll('pre')].filter(e=>e.offsetHeight).map(e=>[box(e),e.textContent.length,!!e.closest('details:not([open])')])
      return {viewport:[innerWidth,innerHeight],ratio:devicePixelRatio,target:box(r),primary:box(r.querySelector('.workspace-primary')),bottom:boxes.slice(0,6),lines,pre};
    };
    window.r1state=()=>{let el=[root.parentElement,root,...root.querySelectorAll('*')];return {
      focus:document.activeElement===window.r1focus,focused:[document.activeElement.tagName,document.activeElement.id,String(document.activeElement.classList)],
      scroll:el.map((e,i)=>[i,e.scrollTop,e.scrollLeft]).filter(a=>a[1]||a[2]),
      controls:el.filter(e=>e.matches('input,button,select,details,[aria-pressed],[aria-selected]')).map(e=>[e.id,e.value,e.checked,e.disabled,e.open,e.getAttribute('aria-selected'),e.getAttribute('aria-pressed')]),
      text:root.innerText,inspector:root.querySelector('.eng-inspector')?.innerText,
      exact:root.querySelector('.exact-result,.projection-attempt')?.textContent,
      preparation:root.querySelector('.projection-review')?.textContent
    }};
    window.r1render=null;
    if(!window.r1orig){
      window.r1orig=XMLSerializer.prototype.serializeToString;
      XMLSerializer.prototype.serializeToString=function(n) {
        if(n.querySelector?.('.studio-capture-surface')) {
          const t=document.querySelector('[data-studio-export] .studio-capture-surface')||document.querySelector(q);
          window.r1render=window.r1boxes(t);
          window.r1render.svg=[n.getAttribute('width'),n.getAttribute('height')];
        }
        return window.r1orig.call(this,n)
      }
    }
    """,focus)
    before=js('return r1state()')
    live=js('return r1boxes(document.querySelector(".studio-main-surface .studio-capture-surface"))')
    (folder/(label+'-desktop.png')).write_bytes(base64.b64decode(req('GET',p+'/screenshot')))
    js("document.querySelector('.capture-action').click()")
    wait(lambda:js("return ['failed','saved'].includes(document.querySelector('.capture-action').dataset.capturePhase)"))
    title=js("return document.querySelector('.capture-action').title")
    m=re.match(r'Saved (\d+)×(\d+) surface to (.*?\.png)\.',title)
    assert m,title
    png=folder/(label+'-capture.png')
    shutil.copyfile(m[3],png)
    time.sleep(.32)
    after=js('return r1state()')
    assert js("return !document.querySelector('[data-studio-export]')")
    pixels=struct.unpack('>II',png.read_bytes()[16:24])
    render=js('return window.r1render')
    diff=[k for k in before if before[k]!=after.get(k)]
    print('EXPORT',label,pixels,'target',live['target'][3:7],'expanded',render and render['target'][3:7],'bottom',render and render['bottom'][0][::7],'changed',diff,flush=True)
    save('pairs/'+label,dict(live=live,expanded=render,pixels=pixels,css=list(map(int,m.group(1,2))),before=before,after=after,changed=diff,binary=sha(binary),png=sha(png)))
    assert not diff and render and pixels[1] == math.ceil(render['target'][4]), (label, diff, pixels, render['target'])
