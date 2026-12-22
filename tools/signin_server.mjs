// Starts signin_mock.mjs and prints its address; signin_page_check.py talks to it.
import { start } from './signin_mock.mjs';
console.log(String(await (await start()).mf.ready));
