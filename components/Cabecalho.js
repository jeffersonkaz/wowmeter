export default function Cabecalho() {
  return (
    <header className="topo">
      <div className="wrap">
        <a className="marca" href="/">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe1a3"/><stop offset="1" stopColor="#b9782f"/></linearGradient></defs>
            <path d="M20 3 34 9v10c0 9-6 15-14 18C12 34 6 28 6 19V9z" fill="#2a1b10" stroke="url(#lg)" strokeWidth="2"/>
            <path d="M21.5 9 13 22h6l-2 9 9-13h-6z" fill="url(#lg)"/>
          </svg>
          <span><b>RELATÓRIO DE COMBATE</b><small>WoW Forever · análise do log de combate</small></span>
        </a>
      </div>
      <nav className="menu" aria-label="Seções">
        <a href="/#dano">Dano</a>
        <a href="/#cura">Cura</a>
        <a href="/#como">Como gravar</a>
      </nav>
    </header>
  );
}
