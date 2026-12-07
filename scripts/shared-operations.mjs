import {SharedNativePush} from '../backend/src/shared/native-push.mjs';
import {importSharedSuppliers} from '../backend/src/shared/supplier-import.mjs';
import {SharedRetention} from '../backend/src/shared/retention.mjs';
import {SharedConfiguration} from '../backend/src/shared/configuration.mjs';
import {SharedAdminAuth} from '../backend/src/shared/admin-auth.mjs';
import {SharedPush} from '../backend/src/shared/push.mjs';
import {SharedAccountMail} from '../backend/src/shared/account-mail.mjs';
import {readSharedKeyRing,createSharedSmtpSender} from '../backend/src/shared/mail-configuration.mjs';
import {requireSharedSchema} from '../backend/src/shared/schema.mjs';
import {migrateSharedSchema} from '../backend/src/shared/schema.mjs';
import { SharedOnboarding } from "../backend/src/shared/onboarding.mjs";
import { migrateSharedCredentials } from "../backend/src/shared/credentials.mjs";
import { SharedAccounts } from "../backend/src/shared/accounts.mjs";
import { SharedMobileAccess } from "../backend/src/shared/mobile-access.mjs";
import { SharedEnquiries } from "../backend/src/shared/enquiries.mjs";
import { SharedAuth } from "../backend/src/shared/auth.mjs";
import { importSharedAuth } from "../backend/src/shared/auth-import.mjs";
import { SharedPostgres } from "../backend/src/shared/postgres.mjs";
import { SharedNotifications } from "../backend/src/shared/notifications.mjs";
import { SharedWorker } from "../backend/src/shared/worker.mjs";
import { importSharedSnapshot } from "../backend/src/shared/import.mjs";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
let store,mailSender;
try {
  const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: { backup: { type: "string" }, apply: {type:"boolean",default:false}, "batch-size": {type:"string"} },
    }),
    [command] = positionals;
  if (
    positionals.length !== 1 ||
    ![
      "schema",
      "import",
      "probe",
      "probe-worker",
      "notification-worker",
      "account-mail-worker",
      "verify-schema",
      "cleanup",
      "import-auth",
      "import-suppliers",
    ].includes(command)
  )
    throw Error(
      "Choose schema, verify-schema, cleanup [--apply] [--batch-size 250], import --backup DIR, probe, probe-worker, notification-worker, account-mail-worker, import-auth --backup DIR, or import-suppliers --backup DIR [--apply].",
    );
  if((command!=="cleanup"&&command!=="import-suppliers"&&values.apply)||(command!=="cleanup"&&values["batch-size"]!==undefined))throw Error("Retention flags require the cleanup command.");
  const connectionString = process.env.AGENTIBE_SHARED_DATABASE_URL;
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw Error("PostgreSQL configuration required.");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname),
    ssl = local
      ? false
      : {
          rejectUnauthorized: true,
          ...(process.env.AGENTIBE_SHARED_CA_FILE
            ? {
                ca: await readFile(process.env.AGENTIBE_SHARED_CA_FILE, "utf8"),
              }
            : {}),
        };
  store = new SharedPostgres({ connectionString, ssl });
  if(command==="cleanup")console.log(JSON.stringify(await new SharedRetention({store}).run({apply:values.apply,batchSize:values["batch-size"]===undefined?250:Number(values["batch-size"])})));
  if (command === "schema") {
    console.log(JSON.stringify(await migrateSharedSchema(store)));
  }

  if(command==='verify-schema')console.log(JSON.stringify(await requireSharedSchema(store)));
  if(command==='account-mail-worker'){
    await requireSharedSchema(store);
    if(process.env.AGENTIBE_SHARED_MANAGED_MAIL==='1'){const configuration=new SharedConfiguration({store,auth:new SharedAdminAuth({store,keyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_ADMIN_KEYRING_FILE)})});mailSender=configuration.sender();await mailSender.configured();}else mailSender=createSharedSmtpSender();if(!mailSender)throw Error('Account email delivery is disabled.');
    const mail=new SharedAccountMail({auth:new SharedAuth({store,role:'supplier'}),keyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_MAIL_KEYRING_FILE),publicOrigin:process.env.AGENTIBE_PUBLIC_ORIGIN,sender:mailSender,enabled:true});
    const stop=new AbortController();for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop.abort());
    const worker=new SharedWorker({store,handlers:{supplier_account_mail:mail.handler()},concurrency:2,onEvent:event=>{if(event.event==='database_unavailable')console.error('Account mail worker database unavailable; retrying.');}});
    console.log(JSON.stringify({workerStarted:true,queues:['supplier_account_mail'],deliveryEnabled:true}));
    await worker.run({signal:stop.signal});
  }
  if(command==='import-suppliers'){if(!values.backup)throw Error('Provide a verified offline backup directory.');console.log(JSON.stringify(await importSharedSuppliers(store,values.backup,{apply:values.apply})));}
  if (command === "import-auth") {
    if (!values.backup)
      throw Error("Provide a verified offline backup directory.");
    console.log(JSON.stringify(await importSharedAuth(store, values.backup)));
  }
  if (command === "import") {
    if (!values.backup)
      throw Error("Provide a verified offline backup directory.");
    console.log(
      JSON.stringify(await importSharedSnapshot(store, values.backup)),
    );
  }
  if (command === "probe") {
    if (!(await store.health()).writable)
      throw Error("Writable primary required.");
    const result = await store.enqueue("system", "system_probe", randomUUID(), {
      kind: "readiness_probe",
    });
    console.log(JSON.stringify({ probeJob: result.id, runtimeCutover: false }));
  }
  if (["probe-worker", "notification-worker"].includes(command)) {
    if (!(await store.health()).writable)
      throw Error("Writable primary required.");
    const stop = new AbortController();
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, () => stop.abort());
    let push=null,nativePush=null;
    if(command==='notification-worker'&&process.env.AGENTIBE_PUSH_ENABLED==='true'){
      await requireSharedSchema(store);
      push=new SharedPush({store,buyers:new SharedAuth({store,role:'buyer'}),suppliers:new SharedAuth({store,role:'supplier'}),keyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_PUSH_KEYRING_FILE)});
      if(!push.enabled)throw Error('Valid push configuration is required before starting enabled delivery.');
    }
    if(command==='notification-worker'&&process.env.AGENTIBE_NATIVE_PUSH_ENABLED==='true'){
      await requireSharedSchema(store);nativePush=new SharedNativePush({store,buyers:new SharedAuth({store,role:'buyer'}),suppliers:new SharedAuth({store,role:'supplier'}),keyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_PUSH_KEYRING_FILE),publicOrigin:process.env.AGENTIBE_PUBLIC_ORIGIN});
    }
    const delivery=async(client,job)=>{if(push)await push.enqueue(client,job);if(nativePush)await nativePush.enqueue(client,job);};
    const worker = new SharedWorker({
      store,
      concurrency: Number(process.env.AGENTIBE_WORKER_CONCURRENCY || 4),
      handlers:
        command === "notification-worker"
          ? {
              supplier_notification: new SharedNotifications(store,{onDelivery:push||nativePush?delivery:null}).handler(),
              ...(push?{web_push_delivery:push.handler()}:{}),
              ...(nativePush?{native_push_delivery:nativePush.handler()}:{}),
              buyer_notification: new SharedNotifications(store, {
                role: "buyer",onDelivery:push||nativePush?delivery:null,
              }).handler(),
            }
          : {
              system_probe: async (_payload, context) => {
                try {
                  await store.put("worker_probe", "system", context.id, {
                    requestId: context.requestId,
                  });
                } catch (error) {
                  if (error.status !== 409) throw error;
                }
                return { checked: true };
              },
            },
      onEvent: (event) => {
        if (event.event === "database_unavailable")
          console.error("Shared worker database unavailable; retrying.");
      },
    });
    console.log(
      JSON.stringify({
        workerStarted: true,
        queues:
          command === "notification-worker"
            ? ["supplier_notification", "buyer_notification",...(push?["web_push_delivery"]:[]),...(nativePush?["native_push_delivery"]:[])]
            : ["system_probe"],
        businessHandlersConnected: command === "notification-worker",
        applicationEventProducersConnected: false,
      }),
    );
    await worker.run({ signal: stop.signal });
  }
} catch (error) {
  const code = /^[A-Z0-9_]{2,30}$/.test(error.code || "")
    ? error.code
    : "operation_failed";
  console.error(
    "Shared operation failed (" +
      code +
      "). Check the private configuration and migration instructions.",
  );
  process.exitCode = 1;
} finally {
  mailSender?.close();
  if (store) await store.close();
}
