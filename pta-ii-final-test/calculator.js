/** Four-operation calculator. Parse arithmetic directly, with ordinary precedence and grouping. */
export function calculate(expression) {
  const source=String(expression).replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replace(/\s/g,'');
  const tokens=source.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[()+*/-]/g)||[];
  if(!tokens.length||tokens.join('')!==source)throw Error('Check the expression.');
  let i=0;
  function factor() {
    const token=tokens[i++];
    if(token==='+')return factor();
    if(token==='-')return -factor();
    if(token==='('){
      const value=sum();
      if(tokens[i++]!==')')throw Error('Close the parentheses.');
      return value;
    }
    if(!token||!/^\d|^\./.test(token))throw Error('Finish the expression.');
    return Number(token);
  }
  function product() {
    let value=factor();
    while(['*','/'].includes(tokens[i])){
      const op=tokens[i++],rhs=factor();
      if(op==='/'&&rhs===0)throw Error('Cannot divide by zero.');
      value=op==='*'?value*rhs:value/rhs;
    }
    return value;
  }
  function sum() {
    let value=product();
    while(['+','-'].includes(tokens[i])){
      const op=tokens[i++],rhs=product();
      value=op==='+'?value+rhs:value-rhs;
    }
    return value;
  }
  const result=sum();
  if(i!==tokens.length)throw Error('Check the operators and parentheses.');
  if(!Number.isFinite(result))throw Error('Result is out of range.');
  return String(Number(result.toPrecision(14)));
}
const keys=['AC','(',')','⌫','7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+','×10ⁿ'];
export function pressCalculator(state,key) {
  if(key==='AC'){state.expression='';delete state.result;delete state.error;return}
  delete state.error;
  if(key==='='){
    try{state.result=calculate(state.expression)}catch(e){state.error=e.message}
    return;
  }
  if(key==='⌫'){state.expression=(state.expression||'').slice(0,-1);delete state.result;return}
  if(!keys.includes(key))return;
  if(key==='×10ⁿ'){
    const base=state.result??state.expression;
    if(base && /[0-9.]$/.test(base) && !/[eE][+-]?\d*$/.test(base)){
      state.expression=base+'E';delete state.result;
    }
    return;
  }
  if(state.result!==undefined){
    state.expression=['+','−','×','÷'].includes(key)?state.result:'';
    delete state.result;
  }
  if((state.expression||'').length<80)state.expression=(state.expression||'')+key;
}
export function mountCalculator(dialog,state) {
  const title=dialog.querySelector('h3');
  if(!title||!dialog.querySelector('.tool-row'))return;
  const details=document.createElement('details');
  details.className='pocket-calc';details.open=!!state.open;
  const names={'AC':'Clear calculator','⌫':'Backspace','÷':'Divide','×':'Multiply','−':'Subtract','+':'Add','=':'Equals','(':'Open parenthesis',')':'Close parenthesis'};
  details.innerHTML='<summary>▦ &nbsp;Calculator</summary><div class="calc-shell"><div class="calc-screen"><small>CALCULATOR</small><div class="calc-expression"></div><output aria-live="polite"></output></div><div class="calc-keys">'+keys.map(k=>`<button type="button" data-calc="${k}" aria-label="${names[k]||k}">${k}</button>`).join('')+'</div><small>Enter your final answer in the mission.</small></div>';
  title.after(details);
  const paint=()=>{
    details.querySelector('.calc-expression').textContent=state.expression||' ';
    details.querySelector('output').textContent=state.error||state.result||(!state.expression?'0':'');
  };
  const press=key=>{pressCalculator(state,key);paint()};
  details.addEventListener('toggle',()=>{state.open=details.open});
  details.addEventListener('click',event=>{
    const key=event.target.closest('[data-calc]')?.dataset.calc;
    if(key){event.stopPropagation();press(key)}
  });
  details.addEventListener('keydown',event=>{
    if(!details.open||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.key==='Enter' && event.target.tagName==='BUTTON')return event.stopPropagation();
    if(event.key==='Enter' && event.target.tagName==='SUMMARY')return event.stopPropagation();
    const key=({'*':'×','/':'÷','-':'−',Backspace:'⌫',Delete:'AC',Enter:'=',e:'×10ⁿ',E:'×10ⁿ'})[event.key]||event.key;
    if(!keys.includes(key))return;
    event.preventDefault();event.stopPropagation();press(key);
  });
  paint();
}
