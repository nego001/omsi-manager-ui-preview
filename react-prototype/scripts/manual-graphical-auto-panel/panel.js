const states={
 open:['Etapa 1 de 4','Abrir o launcher Auto','O executável original será aberto. Não selecione pastas nem arquivos reais de jogos.','Abrir aplicativo'],
 visible:['Etapa 2 de 4','A janela abriu?','Confira se o Negresco Tools está visível e continua aberto.','Sim, está aberta'],
 keyboard:['Etapa 3 de 4','Navegação pelo teclado','Clique na janela do Negresco Tools. Pressione Tab e Shift + Tab e confira se o foco muda entre os controles. Volte a este painel com o mouse.','Sim, funcionou'],
 scale:['Etapa 4 de 4','Legibilidade da interface','Confira os textos, botões e escala no Negresco Tools. Confirme somente se estão legíveis.','Sim, está legível'],
 complete:['Resultado','Teste visual concluído','Abertura, navegação e legibilidade confirmadas pelo operador. O executável foi identificado nas amostras. Não certifica o sandbox.','Fechar'],
 failed:['Resultado','Teste não verificado','Uma etapa foi interrompida ou o processo não pôde ser confirmado. Consulte o relatório no terminal.','Fechar']
};
let phase='open',busy=false;
const by=id=>document.getElementById(id),next=by('next'),stop=by('stop');
function render(value){
 if(!Object.hasOwn(states,value))return;
 phase=value;const [progress,title,detail,label]=states[value];
 by('progress').textContent=progress;by('title').textContent=title;by('detail').textContent=detail;next.textContent=label;
 stop.hidden=value==='complete'||value==='failed';
}
async function step(action){
 if(busy)return;busy=true;next.disabled=true;stop.disabled=true;
 try{const r=await window.autoLab.step(action);render(r.phase);}catch{render('failed');}
 finally{busy=false;next.disabled=false;stop.disabled=false;}
}
next.addEventListener('click',()=>step(['complete','failed'].includes(phase)?'finish':phase));
stop.addEventListener('click',()=>step('finish'));
window.autoLab.onState(s=>render(s.phase));render(phase);
