import katex from 'katex'
import 'katex/dist/katex.min.css'

/** Draws LaTeX as HTML, with MathML for screen readers. Only our own content reaches it, never text typed by a student. */
export const formula = (latex: string, displayMode: boolean): string => katex.renderToString(latex, { displayMode, throwOnError: false, strict: false })
