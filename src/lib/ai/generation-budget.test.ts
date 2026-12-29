import { test, expect } from "vitest";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

// Isolated disposable PostgreSQL, no network listener or production connection.
const bin = (() => {
  try { return execFileSync("pg_config", ["--bindir"], {encoding:"utf8"}).trim(); }
  catch { return ""; }
})();
const available = !!bin && existsSync(join(bin, "initdb")) && process.getuid?.() !== 0;
test.skipIf(!available)("serializes generation, charges only commits and never refunds provider calls", async () => {
  const root = mkdtempSync(join(tmpdir(),"dn-ai-"));
  const dir = join(root,"db");
  const run = promisify(execFile);
  const sql = async (query:string) => (await run(join(bin,"psql"),
    ["-XAtq","-h",root,"-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-c",query])).stdout.trim();
  let started = false;
  try {
    await run(join(bin,"initdb"),["-D",dir,"-U","postgres","-A","trust","--no-sync"]);
    await run(join(bin,"pg_ctl"),["-D",dir,"-l",join(root,"log"),"-o","-c listen_addresses='' -k "+root,"-w","start"]);
    started = true;
    const read = (name:string) => readFileSync("supabase/migrations/"+name+".sql","utf8");
    const base = read("001_init");
    const ddl = base.slice(base.indexOf("create type public.note_type"), base.indexOf("create table public.profiles"))
      + base.slice(base.indexOf("create table public.deen_notes"),base.indexOf("create table public.saved_share_cards"));
    await sql("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);"+ddl+read("004_deen_notes_quran_refs"));
    await sql(read("20261227000000_ai_generation_budget"));
    const user = "'00000000-0000-0000-0000-000000000001'";
    await sql("insert into auth.users values ("+user+")");
    const reserve = (paid=false, cap=20) => "select public.reserve_ai_generation("+user+","+paid+","+cap+")";
    const call = async (stmt:string) => JSON.parse(await sql("set role service_role; "+stmt));
    await expect(sql("set role authenticated; "+reserve())).rejects.toThrow();
    const pair = await Promise.all([call(reserve()),call(reserve())]);
    expect(pair.map(x=>x.status).sort()).toEqual(["busy","reserved"]);
    const ticket = pair.find(x=>x.ticket).ticket;
    const finish = (id:string, payload:string) => call("select public.finish_ai_generation("+user+",'"+id+"',"+payload+")");
    await expect(finish(ticket,"'{}'")).rejects.toThrow();
    expect((await finish(ticket,"null")).freeUsed).toBe(0);
    const advance = () => sql("update public.ai_account_usage set reserved_at=now()-interval '4 minutes'");
    const body = "'"+JSON.stringify({note_type:"lecture",title:"test",raw_input:"a",summary:"b",short_summary:"b",main_reminder:"c",key_reminders:[],action_steps:[],reflection_questions:[],dua_prompts:[],share_card_text:"d",disclaimer:"e"})+"'";
    for(let i=1;i<=5;i++){
      await advance();
      const slot = await call(reserve());
      expect((await finish(slot.ticket,body)).freeUsed).toBe(i);
      await expect(finish(slot.ticket,body)).rejects.toThrow();
    }
    await sql("delete from public.deen_notes");
    await advance();
    expect((await call(reserve())).status).toBe("quota");
    expect((await call(reserve(true,6))).status).toBe("budget");
    const plus = await call(reserve(true));
    expect((await finish(plus.ticket,body)).freeUsed).toBe(5);
    await sql("delete from auth.users");
    expect(await sql("select count(*) from public.ai_account_usage")).toBe("0");
    expect(await sql("select attempts from public.ai_daily_attempts")).toBe("7");
  } finally {
    if (started) await run(join(bin,"pg_ctl"),["-D",dir,"-m","fast","-w","stop"]);
    rmSync(root,{recursive:true,force:true});
  }
}, 45000);
