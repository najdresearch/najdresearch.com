import { Engine } from "hami-engine";
import bytes from "hami-bytes";
import meta from "hami-cover";

import { setupContract } from "./contract.js";
const createEngine = pools =>
  Engine.fromBytes(bytes, meta, pools ? { spoofConfig: { pools } } : {});
if (document.getElementById("email-demo")) {
  setupContract(createEngine);
}
