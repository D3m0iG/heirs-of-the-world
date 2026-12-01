'use strict';
// A stand-in for a Cloudflare KV namespace, for tests and the local QA server: get/put of strings, kept in memory.
function memoryKV(){const m=new Map();return {store:m,puts:0,async get(k){return m.has(k)?m.get(k):null;},async put(k,v){this.puts++;m.set(k,String(v));}};}
module.exports={memoryKV};
