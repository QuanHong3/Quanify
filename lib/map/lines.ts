/** Where the "Connection lines" switch remembers its choice in this browser. */
export const LINES_KEY = "quanify.lines";

/** Runs before the page paints (see app/layout.tsx), so hidden lines never flash in. */
export const LINES_BOOT = `try{if(localStorage.getItem("${LINES_KEY}")==="off")document.documentElement.dataset.lines="off"}catch(e){}`;
