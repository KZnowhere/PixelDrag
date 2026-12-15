// Verify the actual bytes served, including compatibility files that a
// particular vehicle, viewport or profile may never request in a playthrough.
import { readdirSync, readFileSync } from "node:fs";
import { request } from "@playwright/test";
const [baseURL, revision] = process.argv.slice(2);
if(!baseURL)throw Error("Supply the game URL");
const client=await request.newContext({baseURL,timeout:20000});
const files=readdirSync("public/assets",{recursive:true,encoding:"utf8"})
  .filter(name=>/\.(png|json)$/.test(name));
const failures=[];
let assets=0;
try {
  const home=await client.get("/");
  const html = await home.text();
  if(!home.ok()||new URL(home.url()).origin!==new URL(baseURL).origin||
    !html.includes("/_next/static/"))throw Error("Game not reachable at the requested origin. HTTP "+home.status());
  if (revision && (!/^[0-9a-f]{40}$/.test(revision) || !html.includes(revision))) {
    throw Error("The preview does not identify the expected Git revision");
  }
  for(let i=0;i<files.length;i+=4){
    await Promise.all(files.slice(i,i+4).map(async name=>{
      const res=await client.get("/assets/"+name);
      if(!res.ok()||!(await res.body()).equals(readFileSync("public/assets/"+name))) failures.push([name,res.status()]);
      else assets++;
      await res.dispose();
    }));
  }
  console.log(JSON.stringify({assets,failures,revision}));
  if(failures.length)throw Error("Missing or mismatched assets");
}finally{
  await client.dispose();
}
