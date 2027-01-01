import { pizzaOntology } from "./model/sample.ts";
import { loadOntology } from "./storage.ts";
import { mount } from "./ui/app.ts";
import { bindEvents } from "./ui/events.ts";
import { initialState } from "./ui/state.ts";

bindEvents();
mount(initialState(loadOntology() ?? pizzaOntology()));
