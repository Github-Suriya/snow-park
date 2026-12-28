// Original park mascots share a face rig, scarf and ground shadow.
export default function ParkFriend({ map }) {
  const penguin = map === 'Lake',
    squirrel = map === 'Village';
  const fur = penguin ? '#234769' : squirrel ? '#cd5929' : '#aacde1';
  const light = penguin ? '#426e91' : squirrel ? '#ffab50' : '#ffffff';
  const scarf = penguin ? '#ffb334' : squirrel ? '#12a698' : '#f05158';
  const ink = '#172e46';
  return (
    <svg viewBox="0 0 120 110" aria-hidden="true">
      <defs>
        <radialGradient id="coat" cx=".34" cy=".24" r=".8">
          <stop stopColor={light} />
          <stop offset="1" stopColor={fur} />
        </radialGradient>
        <linearGradient id="bib" x2="0" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor={squirrel ? '#ffe0aa' : '#deeff8'} />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="101" rx="42" ry="6" fill="#355d86" opacity=".22" />
      <g strokeLinejoin="round" strokeLinecap="round">
        {squirrel && (
          <g className="plume">
            <path
              fill="url(#coat)"
              stroke="#ac4925"
              strokeWidth="2"
              d="M55 94Q1 105 5 47C9 5 57 15 51 43C48 59 28 55 32 43Q14 67 56 72Z"
            />
            <path
              fill="#ffcb79"
              d="M9 58Q7 19 35 24Q50 27 46 42Q39 30 28 40Q16 49 29 71Q15 65 15 49Z"
            />
          </g>
        )}
        <g transform={squirrel ? 'translate(12 0)' : 'translate(0 0)'}>
          {!squirrel && !penguin && (
            <circle
              cx="34"
              cy="84"
              r="11"
              fill="white"
              stroke="#b4d1e3"
              strokeWidth="2"
            />
          )}
          {[-1, 1].map((i) => (
            <g key={i} transform={'translate(60 0) scale(' + i + ' 1)'}>
              <ellipse
                cx="15"
                cy="97"
                rx="13"
                ry="6"
                fill={penguin ? '#f89226' : squirrel ? '#ad4621' : '#f6fcff'}
                stroke={penguin ? '#da7221' : fur}
                strokeWidth="1.5"
              />
              {penguin && (
                <path d="M19 53 Q43 64 39 86 Q33 92 19 74" fill={fur} />
              )}
            </g>
          ))}
          <path
            d="M33 73Q33 35 60 36Q87 35 87 73Q90 98 60 99Q30 98 33 73Z"
            fill="url(#coat)"
            stroke={fur}
            strokeWidth="2"
          />
          <ellipse cx="60" cy="80" rx="19" ry="17" fill="url(#bib)" />
          <path d="M73 64Q84 77 95 70L98 81Q78 88 70 71" fill={scarf} />
          <path
            d="M34 59Q60 70 86 59L86 70Q60 81 34 70Z"
            fill={scarf}
            stroke="#284564"
            strokeOpacity=".2"
            strokeWidth="2"
          />
          <path
            d="M41 66Q59 73 77 67"
            fill="none"
            stroke="white"
            strokeWidth="2"
            opacity=".55"
          />
          {!penguin &&
            [-1, 1].map((i) => (
              <g key={i} transform={'translate(60 0) scale(' + i + ' 1)'}>
                <ellipse
                  cx="20"
                  cy="80"
                  rx="6"
                  ry="10"
                  fill="url(#coat)"
                  stroke={fur}
                  transform="rotate(32 20 80)"
                />
                {squirrel ? (
                  <>
                    <path d="M12 31Q23 -5 30 9L28 39" fill={fur} />
                    <path d="M17 29L26 14L26 33" fill="#ffbb8b" />
                  </>
                ) : (
                  <g transform="rotate(13 14 33)">
                    <ellipse
                      cx="14"
                      cy="25"
                      rx="10"
                      ry="24"
                      fill="url(#bib)"
                      stroke={fur}
                      strokeWidth="2"
                    />
                    <ellipse cx="14" cy="24" rx="5" ry="16" fill="#ffbabb" />
                  </g>
                )}
              </g>
            ))}
          <path
            d="M28 47C28 9 92 9 92 47C98 77 22 77 28 47"
            fill={penguin || squirrel ? 'url(#coat)' : 'url(#bib)'}
            stroke={fur}
            strokeWidth="2"
          />
          {penguin && (
            <path
              d="M60 40C38 12 16 66 60 66C104 66 82 12 60 40"
              fill="url(#bib)"
            />
          )}
          {squirrel && (
            <path
              d="M29 47Q46 55 60 49Q76 55 91 47C95 75 25 75 29 47"
              fill="#fff2d6"
            />
          )}
          {[-1, 1].map((i) => (
            <g key={i}>
              <ellipse
                cx={60 + 21 * i}
                cy="53"
                rx="5.4"
                ry="3.3"
                fill="#ff928a"
                opacity=".75"
              />
              <g className="blink">
                <ellipse
                  cx={60 + 13 * i}
                  cy="46"
                  rx="4.4"
                  ry="5.7"
                  fill={ink}
                />
                <circle cx={59 + 13 * i} cy="44" r="1.7" fill="white" />
              </g>
            </g>
          ))}
          {penguin ? (
            <path d="M52 53Q60 46 68 53L60 59Z" fill="#ff9c21" />
          ) : (
            <>
              <path
                d="M56 51Q60 49 64 51Q60 59 56 51"
                fill={squirrel ? ink : '#db737e'}
              />
              <path
                d="M54 56Q57 60 60 55Q63 60 66 56"
                stroke={ink}
                strokeWidth="1.6"
                fill="none"
              />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
