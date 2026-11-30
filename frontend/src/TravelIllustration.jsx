export default function TravelIllustration() {
  return (
    <div className="travel-illustration" aria-hidden="true">
      <span className="illustration-title">Travels, slowly.</span>
      <svg viewBox="0 0 480 260" fill="none">
        <circle className="illustration-sun" cx="350" cy="67" r="37" />
        <path className="illustration-land" d="M0 188Q80 94 170 162T330 152T480 138V260H0Z" />
        <path className="illustration-river" d="M196 260Q327 197 256 165T280 104" />
        <g className="illustration-ink" strokeWidth="2" strokeLinejoin="round">
          <path d="M62 200V151H136V200M54 151L99 124L145 151ZM73 171H126M89 154V199M111 154V199" />
          <path d="M330 211V121H397V211M317 121Q361 109 410 121M330 139H397M330 166H397M342 118V97H385V118M330 97Q361 84 396 97M352 94V76H375V94M341 76L363 62L387 76M363 62V44M354 211V183H374V211" />
          <path d="M31 220H450M57 212V192M56 193C25 171 52 148 56 150C83 172 80 189 56 193ZM163 219V189M162 190C127 170 155 145 163 149C192 170 187 186 162 190ZM433 219V179M432 180C397 160 424 133 433 139C464 158 457 176 432 180Z" />
          <path d="M99 184Q180 100 224 153T363 159" strokeDasharray="5 7" />
        </g>
        {[ [99, 184], [224, 153], [363, 159] ].map(([cx, cy]) => <circle key={cx} className="illustration-point" cx={cx} cy={cy} r="6" />)}
      </svg>
    </div>
  );
}
