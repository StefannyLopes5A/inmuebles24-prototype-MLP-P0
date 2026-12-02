// Whether Mora's entry point on the results page is hidden. It starts hidden: only the guide's
// "Entry on the search page" stop shows it. It lives in memory only (a page refresh hides it again),
// and closing it with the X hides it for the rest of the session.
let dismissed=true;
const listeners=new Set();
export const moraSearchDismissed=()=>dismissed;
export function setMoraSearchDismissed(value){
  if(dismissed===value)return;
  dismissed=value;
  listeners.forEach(listener=>listener());
}
export function subscribeMoraSearch(listener){listeners.add(listener);return()=>listeners.delete(listener);}
