import { createContext } from "react";
// Read by an already rendered node. Geometry, selection and navigation never consume this context.
export const RepresentationFocus = createContext<string | null>(null);
