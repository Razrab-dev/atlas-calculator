(() => {
  if (navigator.webdriver) return;
  const api=document.querySelector('meta[name=calculator-telemetry]')?.content||location.origin;
  let browserId;
  try {browserId=localStorage.getItem('atlas-calculator-visitor') || crypto.randomUUID();localStorage.setItem('atlas-calculator-visitor',browserId);} catch {browserId=crypto.randomUUID();}
  const pageId=crypto.randomUUID(),sent=new Set(),pending=new Set();
  const url=new URL(location.href),ua=navigator.userAgent;
  const audience=['employee','agent'].includes(url.searchParams.get('audience'))?url.searchParams.get('audience'):'unknown';
  const tag=url.searchParams.get('source');
  const source=['telegram','max','email','internal','other'].includes(tag)?tag:document.referrer?(new URL(document.referrer).origin===location.origin?'internal':'external'):'direct';
  const meta={
    device:/iPad|Tablet/i.test(ua)?'tablet':/Mobi|iPhone|Android/i.test(ua)?'mobile':'desktop',
    browser:/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'Other',
    os:/Android/.test(ua)?'Android':/iPhone|iPad|iPod/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Mac OS/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Other',source,audience
  };
  const opSent=new Set();
  const operation=async(kind,program='',detail='',repeat=false)=>{
    const project=document.getElementById('project')?.selectedOptions[0]?.textContent;
    const premise=document.getElementById('premiseType')?.value;
    if(!project||!premise)return;
    const key=[kind,project,premise,program,detail].join('|');
    if(!repeat&&opSent.has(key))return;opSent.add(key);
    const payload={eventId:crypto.randomUUID(),pageId,browserId,kind,project,premise,program,detail,...meta};
    for(let i=0;i<2;i++)try{if((await fetch(api+'/api/operations',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})).ok)return;}catch{}
    opSent.delete(key);
  };
  void operation('open');
  const track=async kind=>{
    if(sent.has(kind)||pending.has(kind))return;
    pending.add(kind);
    for(let attempt=0;attempt<2;attempt++)try{
      const response=await fetch(api+'/api/usage',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,pageId,browserId,funnelVersion:1})});
      if(response.ok){sent.add(kind);break;}
    }catch{}
    pending.delete(kind);
  };
  void track('open');
  const get=id=>document.getElementById(id),edited=new Set();
  const amount=id=>Number(get(id).value.replace(/\s/g,''));
  const sync=()=>{
    const type=get('premiseType').value,base=amount('base'),site=amount('site');
    const flat=type==='flat' && (edited.has('base')||edited.has('site')) && Number.isSafeInteger(base) && Number.isSafeInteger(site) && site>0 && site<=base && (get('month').checked || 2*site>base);
    const sale=type!=='flat' && edited.has('otherBase') && Number.isSafeInteger(amount('otherBase')) && amount('otherBase')>0;
    const rent=type==='commercial' && edited.has('rent-area') && !get('rent-result').hidden;
    if(!flat&&!sale&&!rent)return;
    void track('calculate');void operation('parameters');
    if(document.querySelector('.prog:not([hidden]) .prog-head input:checked:not(:disabled)'))void track('select_program');
  };
  document.addEventListener('input',event=>{if(!event.isTrusted)return;if(['base','site','otherBase','commercial-price','rent-area','rent-floor','rent-agreed'].includes(event.target.id))edited.add(event.target.id);sync();});
  document.addEventListener('change',event=>{if(!event.isTrusted)return;if(['project','premiseType'].includes(event.target.id))edited.clear();sync();});
  const inspect=()=>{
    for(const checkbox of document.querySelectorAll('.prog:not([hidden]) .prog-head input:checked:not(:disabled)'))void operation('program',checkbox.id.replace('on-',''));
    for(const group of document.querySelectorAll('.subsidy-selected'))void operation('program',group.querySelector('span')?.textContent.includes('семейной')?'family-subsidy':'standard-subsidy');
    if(get('on-subs')?.checked && get('s-manual')?.open && !get('s-result').hidden)void operation('program','manual-subsidy');
    for(const type of ['parking','storage'])if(amount('bundle-'+type)>0)void operation('extras','',type);
    if(get('premiseType').value==='flat' && !get('flatErr').hidden)void operation('restriction','','invalid_prices');
    if(get('price-warning')?.open)void operation('restriction','','discount20');
    if(get('on-mort')?.checked && !get('m-warn').hidden)void operation('restriction','mort','invalid_pv');
    if(get('on-tr')?.checked && !get('tr-err').hidden)void operation('restriction','tr','invalid_tranche');
    if(get('on-loyalty')?.checked && get('loyalty-result').hidden)void operation('restriction','loyalty','loyalty_unavailable');
    if(get('on-subs')?.checked){
      for(const group of document.querySelectorAll('.subsidy-selected'))if([...group.querySelectorAll('.preset-result')].some(el=>el.textContent.includes('недоступна')))void operation('restriction','subs','subsidy_unavailable');
      if(get('s-manual')?.open && get('s-result').hidden)void operation('restriction','manual-subsidy','invalid_subsidy');
    }
  };
  let timer;for(const eventName of ['input','change','click'])document.addEventListener(eventName,event=>{if(!event.isTrusted)return;clearTimeout(timer);timer=setTimeout(inspect,400);});
  document.addEventListener('calculator:pdf-generated',()=>{void track('pdf');void operation('pdf','','',true);});
  document.addEventListener('calculator:pdf-error',event=>{
    const code=['pdf_canvas','pdf_color','pdf_library','pdf_render','pdf_save'].includes(event.detail?.code)?event.detail.code:'pdf_error';
    void operation('error','',code,true);
  });
  document.addEventListener('calculator:bank-error',event=>{
    const {code,kind}=event.detail||{};
    if(['bank_network','bank_timeout','bank_response'].includes(code))void operation('error',kind==='loyalty'?'loyalty':'subs',code);
  });
  window.addEventListener('error',event=>{
    if(event.target!==window&&event.target?.tagName!=='SCRIPT')return;
    if(event.target?.src?.endsWith('/html2pdf.bundle.min.js'))return;
    void operation('error','',event.target?.tagName==='SCRIPT'?'js_resource':'js_runtime');
  },true);
  window.addEventListener('unhandledrejection',()=>{void operation('error','','js_runtime');});
})();
