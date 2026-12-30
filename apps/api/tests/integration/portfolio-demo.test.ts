import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, Server } from 'node:http';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { prisma } from '../helpers/db';
import { createShop, createMedicine } from '../helpers/factories';

describe('Hosted portfolio demo', () => {
  let server: Server;
  let base: string;
  let accessToken: string;
  const original = env.PORTFOLIO_DEMO_ENABLED;
  beforeAll(async () => {
    env.PORTFOLIO_DEMO_ENABLED = 'true';
    server=createServer(createApp());
    await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
    const address=server.address();
    if(!address || typeof address==='string') throw new Error('No listener');
    base=`http://127.0.0.1:${address.port}/api/v1`;
  });
  afterAll(async()=>{
    env.PORTFOLIO_DEMO_ENABLED=original;
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  });
  const request = (path:string,method='GET',body?:unknown, token=accessToken)=>fetch(base+path,{
    method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  it('rejects malformed and oversized JSON without echoing request data', async () => {
    const malformed = await fetch(base + '/auth/demo', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'audit-request-1' },
      body: '{"password":"synthetic-secret-marker"',
    });
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get('x-request-id')).toBe('audit-request-1');
    const text = await malformed.text();
    expect(JSON.parse(text).error.code).toBe('INVALID_JSON');
    expect(text).not.toContain('synthetic-secret-marker');
    const oversized = await fetch(base + '/auth/demo', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'x'.repeat(1024 * 1024 + 1) }),
    });
    expect(oversized.status).toBe(413);
    expect((await oversized.json() as any).error.code).toBe('PAYLOAD_TOO_LARGE');
  });
  it('provisions only a dedicated synthetic tenant and repeats login without reseeding',async()=>{
    const login=await request('/auth/demo','POST',{});
    expect(login.status).toBe(200);
    const first=await login.json() as any;
    accessToken=first.data.accessToken;
    const profile=await (await request('/auth/me')).json() as any;
    expect(profile.data.shop.name).toContain('Sample Pharmacy');
    expect(profile.data.shop.aadhaarNumber).toBeNull();
    const again=await (await request('/auth/demo','POST',{})).json() as any;
    expect(again.data.user.shopId).toBe(first.data.user.shopId);
    expect(await prisma.medicine.count({where:{shopId:first.data.user.shopId}})).toBe(4);
    expect(await prisma.bill.count({where:{shopId:first.data.user.shopId}})).toBe(1);
    expect((await request('/analytics/dashboard')).status).toBe(200);
    expect((await request('/bills')).status).toBe(200);
    const med=await prisma.medicine.findFirstOrThrow({where:{shopId:first.data.user.shopId,name:'Cetirizine'}});
    expect((await request('/batches/fefo?medicineId='+med.id+'&quantity=2')).status).toBe(200);
  });
  it('blocks all guest mutations, AI spend, other shop reads, and administration',async()=>{
    const other=await createShop();
    const medicineId=await createMedicine(other.shopId);
    expect((await request('/medicines/'+medicineId)).status).toBe(404);
    for(const [path,method] of [['/medicines','POST'],['/bills','POST'],['/ai/query','POST'],['/shops/me','PATCH'],['/auth/staff','POST'],['/subscriptions/subscribe','POST']]){
      expect((await request(path,method,{})).status).toBe(403);
    }
    expect((await request('/admin/shops')).status).toBe(403);
  });
});
