import Medidor from "@/components/Medidor";
import { meta } from "@/lib/seo";
import LutasAddon from "@/components/LutasAddon";

// Log de combate: arraste o arquivo do /combatlog e veja dano e cura por habilidade (antes era a página inicial)
export const metadata = meta({
  titulo: "Log de combate",
  descricao: "Analise o log de combate do WoW Forever: cada luta contra chefe separada, o grupo lado a lado, dano e cura por habilidade, mortes, buffs e debuffs, lançamentos e a ficha de cada jogador.",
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
            <li><span>01</span><div>No jogo, digite <code>/combatlog</code>. O chat avisa &quot;Combat being logged&quot;. Com o addon <b>Bruxo Log</b>, o jogo pergunta sozinho ao entrar numa masmorra ou raid.</div></li>
            <li><span>02</span><div>Ligue também o <b>registro avançado</b> de combate (o Bruxo Log liga junto). Sem ele, a página não mostra a vida do chefe, a mana nem a vida antes de cada golpe nas mortes.</div></li>
            <li><span>03</span><div>Jogue normalmente. Cada luta contra chefe aparece separada; o resto fica em &quot;Fora dos chefes&quot;.</div></li>
            <li><span>04</span><div>Digite <code>/combatlog</code> de novo para parar. Se o arquivo parecer incompleto, dê <code>/reload</code> ou saia do jogo: o Forever pode segurar o fim do arquivo até lá.</div></li>
            <li><span>05</span><div>Arraste o arquivo mais recente da pasta <code>World of Warcraft\_forever_\Logs</code> para esta página.</div></li>
          </ol>
        </section>
        <footer></footer>
      </div>
    </main>
  );
}
