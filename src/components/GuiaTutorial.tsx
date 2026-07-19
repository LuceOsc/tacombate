interface Props {
  texto: string;
  paso: number;
  total: number;
}

export default function GuiaTutorial({ texto, paso, total }: Props) {
  return (
    <div className="guia-tutorial">
      <span className="guia-tutorial-icono">🎓</span>
      <span className="guia-tutorial-texto">{texto}</span>
      <span className="guia-tutorial-progreso">
        {Math.min(paso + 1, total)}/{total}
      </span>
    </div>
  );
}
