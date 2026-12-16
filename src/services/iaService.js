import { supabase } from "../lib/supabase";

export async function envoieIARealisation(description, competences) {
    let minuteurReponse = null;

    try {
        const resultat = await Promise.race([
            supabase.functions.invoke("ia-request", {
                body: {
                    description,
                    competences,
                },
            }),
            new Promise((resolve, reject) => {
                minuteurReponse = window.setTimeout(() => {
                    reject(new Error("L’IA n’a pas répondu dans le délai de 1 min 30 s. Veuillez réessayer plus tard."));
                }, 90000);
            }),
        ]);

        if (resultat.error) throw resultat.error;

        if (!resultat.data.success) {
            throw new Error(resultat.data.error);
        }

        return resultat.data.reponse;
    } finally {
        if (minuteurReponse) {
            window.clearTimeout(minuteurReponse);
        }
    }
}
