import type {ReactNode} from 'react';
import {useId} from 'react';
export default function SoundDisclosure({title,description,open,onChange,children}:{title:string;description?:string;open:boolean;onChange:(open:boolean)=>void;children:ReactNode}){
 const id=useId();
 return <section className="sound-disclosure"><h3><button type="button" className="btn secondary sound-disclosure-trigger" aria-expanded={open} aria-controls={id} onClick={()=>onChange(!open)}><span>{title}</span><span aria-hidden="true">{open?'−':'+'}</span></button></h3>{description&&<p className="sound-disclosure-description">{description}</p>}<div id={id} hidden={!open} style={!open?{display:'none'}:undefined}>{children}</div></section>;
}
