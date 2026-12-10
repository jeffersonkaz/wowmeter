import Medidor from "@/components/Medidor";
import { meta } from "@/lib/seo";
import LutasAddon from "@/components/LutasAddon";

export const metadata = meta({
  tituloCompleto: "WoW Meter · Log de combate e mercado do WoW Forever",
  descricao: "Log de combate e mercado do WoW Forever: dano e cura por habilidade, preços do leilão de hora em hora, lucro de fabricação e leveling de profissões de 1 a 300.",
  caminho: "/", imagem: "site",
});

export default function Inicio() {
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
