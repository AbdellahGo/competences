import { createApp } from 'vue'
import App from './App.vue'
import router from "./router"

// Charte graphique maison "Socle" (doc : docs/charte-socle.html)
import './assets/socle.css'


const app = createApp(App)

app.use(router)
app.mount("#app")
