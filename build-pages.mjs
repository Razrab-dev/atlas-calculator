import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const api='https://atlas-agent-pilot-202611.annualskink5.chatgpt.site/api/client-pricing';
const html=await read('calculator.html');
const marker='content="/api/client-pricing"';
if(html.split(marker).length!==2) throw new Error('Missing or duplicated pricing endpoint marker');
if(/agentRates|agent-presentation|reward-|вознагражден|data-parameter="kv"|\/usage\.js|(?:13\.57|15\.56)\b/i.test(html)){
  throw new Error('The export contains internal settings or tracking');
}
const folder=resolve(process.argv[2]??'dist-pages');
await mkdir(folder,{recursive:true});
await writeFile(resolve(folder,'index.html'),html.replace(marker,'content="'+api+'"').replace('</head>','<meta name="calculator-telemetry" content="'+new URL(api).origin+'"></head>').replace('</body>','<script src="usage.js" defer></script></body>'));
for(const file of ['html2pdf.bundle.min.js','html2pdf.bundle.min.js.LICENSE.txt','usage.js']){
  await copyFile(new URL(file,import.meta.url),resolve(folder,file));
}
await writeFile(resolve(folder,'.nojekyll'),'');
