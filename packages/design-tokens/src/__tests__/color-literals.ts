/**
 * A2.4, A11 — les formes de couleur écrites en dur que la garde
 * `no-hardcoded-colors` refuse hors du fichier de jetons.
 *
 * À part du test pour être éprouvées sur des cas connus : une garde qu'aucun
 * cas négatif n'exerce peut ne rien voir sans que personne le sache.
 */

// Hex à 3, 4, 6 ou 8 chiffres. Pas après un mot ou une interpolation
// (`${x}#face`, `issue#1234`) : ce sont des identifiants, pas des couleurs.
const HEX = /(?<![\w}$])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-fA-F])/g;

// Appels littéraux seulement : un canal numérique suit la parenthèse. Un
// appel sur des données (`rgb(c.r, c.g, c.b)`, F2.5) n'est pas visé.
const RGB = /rgba?\(\s*[\d.]/g;
const HSL = /hsla?\(\s*[\d.]/g;

/** Les couleurs nommées de CSS (Color Level 4), hors `transparent` et `currentColor`. */
const NAMED = [
  'aliceblue', 'antiquewhite', 'aqua', 'aquamarine', 'azure', 'beige', 'bisque', 'black',
  'blanchedalmond', 'blue', 'blueviolet', 'brown', 'burlywood', 'cadetblue', 'chartreuse',
  'chocolate', 'coral', 'cornflowerblue', 'cornsilk', 'crimson', 'cyan', 'darkblue', 'darkcyan',
  'darkgoldenrod', 'darkgray', 'darkgreen', 'darkgrey', 'darkkhaki', 'darkmagenta',
  'darkolivegreen', 'darkorange', 'darkorchid', 'darkred', 'darksalmon', 'darkseagreen',
  'darkslateblue', 'darkslategray', 'darkslategrey', 'darkturquoise', 'darkviolet', 'deeppink',
  'deepskyblue', 'dimgray', 'dimgrey', 'dodgerblue', 'firebrick', 'floralwhite', 'forestgreen',
  'fuchsia', 'gainsboro', 'ghostwhite', 'gold', 'goldenrod', 'gray', 'green', 'greenyellow',
  'grey', 'honeydew', 'hotpink', 'indianred', 'indigo', 'ivory', 'khaki', 'lavender',
  'lavenderblush', 'lawngreen', 'lemonchiffon', 'lightblue', 'lightcoral', 'lightcyan',
  'lightgoldenrodyellow', 'lightgray', 'lightgreen', 'lightgrey', 'lightpink', 'lightsalmon',
  'lightseagreen', 'lightskyblue', 'lightslategray', 'lightslategrey', 'lightsteelblue',
  'lightyellow', 'lime', 'limegreen', 'linen', 'magenta', 'maroon', 'mediumaquamarine',
  'mediumblue', 'mediumorchid', 'mediumpurple', 'mediumseagreen', 'mediumslateblue',
  'mediumspringgreen', 'mediumturquoise', 'mediumvioletred', 'midnightblue', 'mintcream',
  'mistyrose', 'moccasin', 'navajowhite', 'navy', 'oldlace', 'olive', 'olivedrab', 'orange',
  'orangered', 'orchid', 'palegoldenrod', 'palegreen', 'paleturquoise', 'palevioletred',
  'papayawhip', 'peachpuff', 'peru', 'pink', 'plum', 'powderblue', 'purple', 'rebeccapurple',
  'red', 'rosybrown', 'royalblue', 'saddlebrown', 'salmon', 'sandybrown', 'seagreen',
  'seashell', 'sienna', 'silver', 'skyblue', 'slateblue', 'slategray', 'slategrey', 'snow',
  'springgreen', 'steelblue', 'tan', 'teal', 'thistle', 'tomato', 'turquoise', 'violet',
  'wheat', 'white', 'whitesmoke', 'yellow', 'yellowgreen',
] as const;

// Une couleur nommée n'est visée qu'en position de valeur de couleur : propriété
// de style, attribut SVG ou déclaration CSS. Ailleurs, `red` ou `tan` sont des mots.
const PROPERTY = '(?:color|background(?:-?color)?|fill|stroke|border(?:-?(?:top|right|bottom|left))?(?:-?color)?|outline(?:-?color)?|stop-?color)';
const NAMED_IN_STYLE = new RegExp(
  `\\b${PROPERTY}\\s*[:=]\\s*['"\`]?(?:${NAMED.join('|')})(?![\\w-])`, 'gi');

export type ColorScope = {
  /** Interface du studio : `rgb()` y est refusé, il reste une couleur de contenu dans les moteurs. */
  readonly chrome: boolean;
  /** Fichier d'essai : il décrit des entrées refusées ou des SVG de fixture. */
  readonly test: boolean;
};

/** Les couleurs écrites en dur d'une ligne, selon la portée du fichier. */
export function hardcodedColors(line: string, scope: ColorScope): readonly string[] {
  return [
    ...(line.match(HEX) ?? []),
    ...(scope.chrome && !scope.test ? line.match(RGB) ?? [] : []),
    ...(scope.test ? [] : line.match(HSL) ?? []),
    ...(scope.test ? [] : line.match(NAMED_IN_STYLE) ?? []),
  ];
}
