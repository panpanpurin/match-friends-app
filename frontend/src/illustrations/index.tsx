/** Original artwork made for Atlax: round characters with anime faces. Pieces live in shapes.tsx. */
import { Character, Check, colors, Heart, Lines, Scene, Sparkle, type Hue } from './shapes';

const { surface, line, white, ink } = colors;

export function LoginArt() {
  return (
    <Scene>
      <circle cx="200" cy="210" r="128" fill={colors.purple} opacity="0.1" />
      <circle cx="200" cy="210" r="92" fill={colors.purple} opacity="0.12" />
      <Character x={200} y={232} hue="purple" scale={1.45} mouth="smile" hat="topHat" wave />
      <Sparkle x={300} y={96} scale={1.3} />
      <Sparkle x={104} y={268} scale={0.8} hue="pink" />
      <Sparkle x={336} y={170} scale={0.6} hue="blue" />
    </Scene>
  );
}

export function RegisterArt() {
  return (
    <Scene>
      <rect x="92" y="118" width="216" height="150" rx="24" fill={surface} />
      <Character x={150} y={193} hue="pink" scale={0.62} />
      <Lines x={196} y={170} widths={[84, 60, 72]} />
      <circle cx="300" cy="270" r="30" fill={colors.green} />
      <path d="M300 256v28M286 270h28" stroke={ink} strokeWidth="7" strokeLinecap="round" />
    </Scene>
  );
}

export function HomeArt() {
  return (
    <Scene>
      <path
        d="M120 170Q200 90 280 170M120 230Q140 300 200 300T280 230"
        fill="none"
        stroke={line}
        strokeWidth="4"
        strokeDasharray="2 12"
        strokeLinecap="round"
      />
      <Character x={120} y={190} hue="blue" look={1} scale={0.85} />
      <Character x={280} y={190} hue="pink" look={-1} scale={0.85} />
      <Character x={200} y={290} hue="yellow" scale={0.85} mouth="open" />
      <Heart x={200} y={124} scale={1.1} />
    </Scene>
  );
}

export function PeopleArt() {
  return (
    <Scene>
      <path d="m248 248 52 52" stroke={line} strokeWidth="18" strokeLinecap="round" />
      <circle cx="190" cy="190" r="78" fill={surface} stroke={white} strokeWidth="10" />
      <Character x={190} y={196} hue="purple" scale={0.9} />
      <Character x={308} y={128} hue="green" scale={0.42} look={-1} />
    </Scene>
  );
}

const groupMembers: { x: number; hue: Hue }[] = [
  { x: 104, hue: 'blue' },
  { x: 168, hue: 'pink' },
  { x: 232, hue: 'yellow' },
  { x: 296, hue: 'green' },
];

export function GroupsArt() {
  return (
    <Scene>
      <rect x="72" y="248" width="256" height="10" rx="5" fill={line} />
      {groupMembers.map(({ x, hue }) => (
        <Character key={x} x={x} y={216} hue={hue} scale={0.58} />
      ))}
      <Heart x={200} y={130} />
    </Scene>
  );
}

export function PeopleMatchesArt() {
  return (
    <Scene>
      <circle cx="160" cy="200" r="82" fill={colors.blue} opacity="0.22" />
      <circle cx="240" cy="200" r="82" fill={colors.pink} opacity="0.22" />
      <Character x={128} y={204} hue="blue" look={1} scale={0.7} />
      <Character x={272} y={204} hue="pink" look={-1} scale={0.7} mouth="smile" />
      <Heart x={200} y={198} />
    </Scene>
  );
}

export function GroupMatchesArt() {
  return (
    <Scene>
      <circle cx="200" cy="200" r="104" fill="none" stroke={surface} strokeWidth="16" />
      <Character x={200} y={96} hue="yellow" scale={0.5} />
      <Character x={290} y={252} hue="pink" scale={0.5} mouth="open" />
      <Character x={110} y={252} hue="green" scale={0.5} />
      <Heart x={200} y={200} scale={1.2} />
    </Scene>
  );
}

export function ChatArt() {
  return (
    <Scene>
      <rect x="90" y="104" width="140" height="64" rx="32" fill={surface} />
      <g fill={line}>
        <circle cx="134" cy="136" r="7" />
        <circle cx="160" cy="136" r="7" />
        <circle cx="186" cy="136" r="7" />
      </g>
      <rect x="196" y="186" width="116" height="56" rx="28" fill={colors.purple} />
      <Heart x={254} y={216} scale={0.6} hue="pink" />
      <Character x={136} y={286} hue="yellow" look={1} scale={0.6} />
      <Character x={268} y={290} hue="green" look={-1} scale={0.6} />
    </Scene>
  );
}

export function ProfileArt() {
  return (
    <Scene>
      <rect x="110" y="84" width="180" height="232" rx="28" fill={surface} />
      <Character x={200} y={168} hue="purple" scale={0.82} />
      <Lines x={150} y={248} widths={[100]} />
      <Lines x={170} y={268} widths={[60]} />
      <Check x={282} y={96} />
    </Scene>
  );
}

export function PasswordArt() {
  return (
    <Scene>
      <path
        d="M150 196v-38a50 50 0 0 1 100 0v38"
        fill="none"
        stroke={white}
        strokeWidth="18"
        strokeLinecap="round"
      />
      <Character x={200} y={250} hue="yellow" scale={1.15} mouth="smile" hat="beret" />
    </Scene>
  );
}

export function PreferencesArt() {
  return (
    <Scene>
      <rect x="90" y="96" width="96" height="96" rx="26" fill={colors.pink} />
      <path
        d="M126 168v-42l30-7v40"
        fill="none"
        stroke={ink}
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <circle cx="120" cy="168" r="9" fill={ink} />
      <circle cx="150" cy="160" r="9" fill={ink} />
      <rect x="214" y="96" width="96" height="96" rx="26" fill={colors.blue} />
      <path
        d="M262 128c-10-7-20-7-28-5v38c8-2 18-2 28 5 10-7 20-7 28-5v-38c-8-2-18-2-28 5Z"
        fill={ink}
      />
      <rect x="152" y="220" width="96" height="96" rx="26" fill={colors.yellow} />
      <path d="M182 268h28M196 254v28" stroke={ink} strokeWidth="7" strokeLinecap="round" />
      <circle cx="224" cy="262" r="6" fill={ink} />
      <circle cx="224" cy="278" r="6" fill={ink} />
      <Check x={300} y={100} />
    </Scene>
  );
}

const gearTeeth = [0, 45, 90, 135, 180, 225, 270, 315];

export function AdminArt() {
  return (
    <Scene>
      <g transform="translate(268 140)" fill={surface}>
        {gearTeeth.map((angle) => (
          <rect
            key={angle}
            x="-11"
            y="-60"
            width="22"
            height="28"
            rx="6"
            transform={`rotate(${angle})`}
          />
        ))}
        <path
          d="M-44 0a44 44 0 1 0 88 0a44 44 0 1 0-88 0ZM-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0Z"
          fillRule="evenodd"
        />
      </g>
      <Character x={150} y={250} hue="purple" look={1} />
      <rect x="228" y="226" width="82" height="96" rx="16" fill={surface} />
      <Check x={252} y={252} scale={0.5} />
      <Check x={252} y={274} scale={0.5} />
      <Check x={252} y={296} scale={0.5} />
      <Lines x={266} y={248} widths={[30, 22, 30]} gap={22} />
    </Scene>
  );
}

export function NotFoundArt() {
  return (
    <Scene>
      <Character x={182} y={240} hue="blue" scale={1.05} look={1} mouth="open" />
      <text
        x="252"
        y="170"
        fill={colors.yellow}
        fontSize="72"
        fontWeight="800"
        fontFamily="inherit"
      >
        ?
      </text>
    </Scene>
  );
}
