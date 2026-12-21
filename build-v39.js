const fs=require('fs'),path=require('path');
const babel=require('/tmp/bab/node_modules/@babel/core');
const presetEnv=require('/tmp/bab/node_modules/@babel/preset-env');
const src=fs.readFileSync(process.argv[2],'utf8');
const re=/<script>([\s\S]*?)<\/script>/g;
let out='',last=0,m,n=0,fail=0;
while((m=re.exec(src))!==null){
  out+=src.slice(last,m.index);
  const code=m[1];
  let js=code;
  try{
    const r=babel.transformSync(code,{presets:[[presetEnv,{targets:{ie:'11'},modules:false,bugfixes:true,exclude:['transform-typeof-symbol']}]],sourceType:'script',babelrc:false,configFile:false,comments:true,compact:false,retainLines:false});
    js=r.code;
    n++;
  }catch(e){ fail++; console.error('BLOCK FAIL at',m.index,String(e.message).slice(0,200)); }
  out+='<script>'+js+'</script>';
  last=re.lastIndex;
}
out+=src.slice(last);
const rt=fs.readFileSync('/tmp/bab/node_modules/regenerator-runtime/runtime.js','utf8');
const poly=`
(function(){var w=window;
if(!w.regeneratorRuntime){${rt}}
if(!NodeList.prototype.forEach)NodeList.prototype.forEach=Array.prototype.forEach;
if(!Array.prototype.flat)Array.prototype.flat=function(d){d=d===undefined?1:d;return this.reduce(function(a,v){return a.concat((d>0&&Array.isArray(v))?v.flat(d-1):v);},[]);};
if(!Array.prototype.flatMap)Array.prototype.flatMap=function(f,t){return this.map(f,t).flat();};
if(!Object.fromEntries)Object.fromEntries=function(it){var o={};for(var i=0;i<it.length;i++)o[it[i][0]]=it[i][1];return o;};
if(!String.prototype.replaceAll)String.prototype.replaceAll=function(a,b){var s=String(this);if(a instanceof RegExp)return s.replace(a,b);return s.split(String(a)).join(String(b));};
if(!String.prototype.matchAll)String.prototype.matchAll=function(re){var g=re.global?re:new RegExp(re.source,'g'+(re.flags||''));var r=[],m;while((m=g.exec(this))!==null){r.push(m);if(m.index===g.lastIndex)g.lastIndex++;}return r;};
if(w.Promise&&!Promise.allSettled)Promise.allSettled=function(l){return Promise.all(l.map(function(p){return Promise.resolve(p).then(function(v){return {status:'fulfilled',value:v};},function(e){return {status:'rejected',reason:e};});}));};
if(!Element.prototype.append)Element.prototype.append=function(){for(var i=0;i<arguments.length;i++){var a=arguments[i];this.appendChild(a.nodeType?arguments[i]:document.createTextNode(a));}};
if(!Element.prototype.prepend)Element.prototype.prepend=function(){for(var i=arguments.length-1;i>=0;i--){var a=arguments[i];this.insertBefore(a.nodeType?a:document.createTextNode(a),this.firstChild);}};
if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(){while(this.firstChild)this.removeChild(this.firstChild);this.append.apply(this,arguments);};
})();`;
// insert runtime+polyfills right after the first script block (the boot polyfill block)
const idx=out.indexOf('</script>');
out=out.slice(0,idx)+'</script>\n<script>'+poly+'</script>'+out.slice(idx+9);
fs.writeFileSync(process.argv[3],out);
console.log(JSON.stringify({blocks:n,fail:fail,in:src.length,out:out.length}));
