import { mount } from "svelte";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "./styles/tokens.css";
import App from "./App.svelte";
import { router } from "./lib/router.svelte";

router.start();
mount(App, { target: document.getElementById("app")! });
