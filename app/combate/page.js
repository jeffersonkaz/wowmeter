import Medidor from "@/components/Medidor";
import { meta } from "@/lib/seo";
import LutasAddon from "@/components/LutasAddon";

// Log de combate: arraste o arquivo do /combatlog e veja dano e cura por habilidade (antes era a página inicial)
export const metadata = meta({
  titulo: "Log de combate",
  descricao: "Analise o log de combate do WoW Forever: arraste o arquivo do /combatlog e veja dano e cura por habilidade, críticos, erros e as lutas gravadas pelo addon.",
  caminho: "/combate", imagem: "site",
});

export default function Combate() {
  return (
    <main id="inicio">
      <Medidor/>

      <div className="wrap">
        <LutasAddon/>

        <section className="sec" id="como">
          <p className="chamada">Passo a passo</p>
          <h2>Como gravar o log</h2>
          <ol className="passos">
            <li><span>01</span><div>No jogo, digite <code>/combatlog</code>. O chat avisa &quot;Combat being logged&quot;.</div></li>
            <li><span>02</span><div>Jogue normalmente. Quanto mais luta, mais confiáveis as porcentagens: 200 golpes ou mais já dão uma boa ideia.</div></li>
            <li><span>03</span><div>Digite <code>/combatlog</code> de novo e depois <code>/reload</code>. O Forever só grava o arquivo no reload ou ao sair do jogo.</div></li>
            <li><span>04</span><div>Arraste o arquivo mais recente da pasta <code>World of Warcraft\_forever_\Logs</code> para esta página.</div></li>
          </ol>
        </section>
        <footer></footer>
      </div>
    </main>
  );
}
