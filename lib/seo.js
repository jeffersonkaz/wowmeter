// SEO: título, descrição, endereço canônico e cartão de compartilhamento (Open Graph / X) de cada página.
// No Next, o openGraph de uma página substitui o do layout inteiro; por isso cada página monta o seu aqui.
import { partes } from "@/lib/mercado";

export const SITE = "https://wowmeter.com.br";
export const IMAGENS = {
  site: { url: "/og-wowmeter.jpg", alt: "WoW Meter: mercado, profissões e combate do WoW Forever" },
  mercado: { url: "/og-mercado.jpg", alt: "Casa de leilões do WoW Forever no WoW Meter" },
  fabricacao: { url: "/og-fabricacao.jpg", alt: "Lucro de fabricação e leveling de profissões no WoW Meter" },
};

export function meta({ titulo, tituloCompleto, descricao, caminho, imagem = "mercado", indexar = true }) {
  const img = IMAGENS[imagem] || IMAGENS.mercado;
  const nome = tituloCompleto || (titulo ? `${titulo} · WoW Meter` : "WoW Meter");
  return {
    ...(titulo ? { title: titulo } : {}),
    ...(tituloCompleto ? { title: { absolute: tituloCompleto } } : {}),
    description: descricao,
    alternates: caminho ? { canonical: caminho } : undefined,
    robots: indexar ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website", siteName: "WoW Meter", locale: "pt_BR", url: caminho, title: nome, description: descricao,
      images: [{ url: img.url, width: 1200, height: 630, alt: img.alt }],
    },
    twitter: { card: "summary_large_image", title: nome, description: descricao, images: [img.url] },
  };
}

// Ouro em texto para a descrição: "12g 34s", "56s 7c"
export function ouroTexto(c) {
  if (c == null) return null;
  const { g, s, c: cobre } = partes(c);
  if (g > 0) return `${g.toLocaleString("pt-BR")}g${s ? ` ${s}s` : ""}`;
  if (s > 0) return `${s}s${cobre ? ` ${cobre}c` : ""}`;
  return `${cobre}c`;
}
