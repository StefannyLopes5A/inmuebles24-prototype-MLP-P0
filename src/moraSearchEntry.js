// Whether the user closed Mora's entry point on the results page. It lives in memory only:
// it survives navigation inside the session and resets on a page refresh or when the guide's
// "Entry on the search page" stop asks for it again.
let dismissed=false;
const listeners=new Set();
export const moraSearchDismissed=()=>dismissed;
export function setMoraSearchDismissed(value){
  if(dismissed===value)return;
  dismissed=value;
  listeners.forEach(listener=>listener());
}
export function subscribeMoraSearch(listener){listeners.add(listener);return()=>listeners.delete(listener);}
