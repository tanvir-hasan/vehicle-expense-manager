// Test credentials belong only to the disposable test server. Never use a daily dataset.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {encodeReply}=require("next/dist/compiled/react-server-dom-webpack/client.node");
module.exports=function client(base){
  let cookie="";
  return {
    async fetch(url,options={}) {
      const headers=new Headers(options.headers);
      if(cookie)headers.set("Cookie",cookie);
      for(let retry=0;;retry++) {
        const response=await fetch(new URL(url,base),{...options,headers});
        for(const value of response.headers.getSetCookie())if(value.startsWith("vem_session="))cookie=value.split(";")[0];
        const transient=response.status===400 && /maintenance/i.test((await response.clone().json().catch(()=>({}))).error??"");
        if(!transient||retry>=9)return response;
        await new Promise(resolve=>setTimeout(resolve,150));
      }
    },
    async auth(operation,input={}) {
      return this.fetch(`/api/auth/${operation}`,{method:"POST",headers:{Origin:base,"Content-Type":"application/json"},body:JSON.stringify(input)});
    },
    async create(username="test-"+crypto.randomUUID().replaceAll("-","")) {
      const password="Disposable HTTP test passphrase!";
      const response=await this.auth("register",{username,displayName:"HTTP test account",password,confirmPassword:password});
      assert.equal(response.status,200,await response.text());return {username,password};
    },
    async data() {const response=await this.fetch("/api/data?format=json");assert.equal(response.status,200);return response.json();},
    async invoke(name,args,expectSuccess=true) {
      const manifest=JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json","utf8"));
      const action=Object.entries(manifest.node).find(([,value])=>value.exportedName===name);assert.ok(action,name);
      for(let retry=0;;retry++) {
        const response=await this.fetch("/settings",{method:"POST",headers:{Origin:base,"Next-Action":action[0]},body:await encodeReply(args)});
        const body=await response.text();
        if(!expectSuccess)return {response,body};
        assert.equal(response.status,200,body);
        const line=body.split("\n").find(line=>/^\w+:\{"ok":/.test(line));assert.ok(line,name);
        const result=JSON.parse(line.slice(line.indexOf(":")+1));
        if(!result.ok&&/maintenance/i.test(result.message)&&retry<9){await new Promise(resolve=>setTimeout(resolve,150));continue;}
        assert.equal(result.ok,true,result.message);return result;
      }
    },
  };
};
