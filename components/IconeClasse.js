"use client";
// Ícone da spec do jogador (ou da classe, quando a spec não deu para saber).
// Até a imagem carregar (ou se não carregar) fica um quadradinho na cor da classe.
import { useState } from "react";
import { CORES_CLASSES, NOMES_CLASSES, iconeClasse, iconeSpec } from "@/lib/classes";

export const rotuloSpec = (spec, classe) => [spec && spec.nome, NOMES_CLASSES[classe]].filter(Boolean).join(" · ");

export default function IconeClasse({ classe, spec, cor, className = "" }) {
  const src = spec ? iconeSpec(spec) : iconeClasse(classe);
  const [ok, setOk] = useState(null);
  if (!classe && !spec) return null;
  return (
    <b className={`ico-classe ${className}` + (ok === src ? " img" : "")} style={{ background: cor || CORES_CLASSES[classe] }}
      title={rotuloSpec(spec, classe) || undefined}>
      {src && <img key={src} src={src} alt="" onLoad={() => setOk(src)} onError={() => setOk(null)}/>}
    </b>
  );
}
