export default function Cabecalho() {
  return (
    <header className="topo">
      <div className="wrap">
        <a className="marca" href="/">
          <img src="/martelo.png" alt="" width="46" height="46"/>
          <span><b>WoW Meter</b><small>Analisador de combate do WoW Forever</small></span>
        </a>
      </div>
      <nav className="menu" aria-label="Seções">
        <a href="/#dano">Dano</a>
        <a href="/#cura">Cura</a>
        <a href="/#como">Como gravar</a>
        <a href="/mercado">Mercado</a>
      </nav>
    </header>
  );
}
