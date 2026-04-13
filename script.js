/* =========================
   EVENT LISTENER
========================= */

 
document.addEventListener("DOMContentLoaded", function () {
  const button = document.getElementById("generateBtn");
  button.addEventListener("click", generate);
});
 
/* =========================
   HELPER: IS NON-TERMINAL
   A non-terminal is a single uppercase letter A-Z.
========================= */
 
function isNonTerminal(ch) {
  return typeof ch === "string" && ch.length === 1 && ch >= "A" && ch <= "Z";
}
 
/* =========================
   HELPER: REPLACE AT INDEX
   Replaces the character at index i with replacement.
   If replacement is "" (epsilon), the character is removed.
========================= */
 
function replaceAt(str, i, replacement) {
  return str.slice(0, i) + replacement + str.slice(i + 1);
}
 
/* =========================
   HELPER: NORMALIZE EPSILON
   Converts "ε" or "epsilon" (any case) to empty string "".
========================= */
 
function normalizeRule(rule) {
  const t = rule.trim();
  if (t === "ε" || t.toLowerCase() === "epsilon") return "";
  return t;
}
 
/* =========================
   PARSE GRAMMAR
   Converts textarea input into a grammar object.
   Epsilon productions ("ε" / "epsilon") become "".
   Example: "A -> aA | ε"  →  { A: ["aA", ""] }
========================= */
 
function parseGrammar(input) {
  const grammar = {};
  const lines = input.split("\n");
 
  lines.forEach(line => {
    line = line.trim();
    if (!line.includes("->")) return;
 
    const [lhs, rhs] = line.split("->", 2);
    const left = lhs.trim();
    if (!left) return;
 
    // Map each alternative; keep "" for epsilon — do NOT filter it out
    const rules = rhs.split("|").map(r => normalizeRule(r));
 
    grammar[left] = rules;
  });
 
  return grammar;
}
 
/* =========================
   LEFTMOST DERIVATION (BFS)
   Expands the leftmost non-terminal at each step.
   Epsilon rule ("") removes the non-terminal from the sentential form.
========================= */
 
function leftmostDerivation(grammar, start, target) {
  // Max length we allow a sentential form to grow to before pruning.
  // Must be generous enough for intermediate expansions that later shrink
  // via epsilon. Using target.length * 2 + 10 is safe for typical grammars.
  const maxLen = Math.max(target.length * 2 + 10, 20);
 
  const queue = [[start]];
  const visited = new Set([start]);
 
  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];
 
    // Success
    if (current === target) return path;
 
    // Prune overly long sentential forms
    if (current.length > maxLen) continue;
 
    // Find leftmost non-terminal and expand it
    let expanded = false;
    for (let i = 0; i < current.length; i++) {
      const ch = current[i];
      if (isNonTerminal(ch)) {
        const rules = grammar[ch];
        if (!rules) break; // No rule for this NT → dead end
 
        for (const rule of rules) {
          const next = replaceAt(current, i, rule); // rule="" removes ch
          if (!visited.has(next)) {
            visited.add(next);
            queue.push([...path, next]);
          }
        }
        expanded = true;
        break; // Leftmost: stop after first NT
      }
    }
  }
 
  return ["No derivation found"];
}
 
/* =========================
   RIGHTMOST DERIVATION (BFS)
   Expands the rightmost non-terminal at each step.
   Epsilon rule ("") removes the non-terminal from the sentential form.
========================= */
 
function rightmostDerivation(grammar, start, target) {
  const maxLen = Math.max(target.length * 2 + 10, 20);
 
  const queue = [[start]];
  const visited = new Set([start]);
 
  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];
 
    if (current === target) return path;
 
    if (current.length > maxLen) continue;
 
    // Find rightmost non-terminal and expand it
    for (let i = current.length - 1; i >= 0; i--) {
      const ch = current[i];
      if (isNonTerminal(ch)) {
        const rules = grammar[ch];
        if (!rules) break;
 
        for (const rule of rules) {
          const next = replaceAt(current, i, rule);
          if (!visited.has(next)) {
            visited.add(next);
            queue.push([...path, next]);
          }
        }
        break; // Rightmost: stop after last NT
      }
    }
  }
 
  return ["No derivation found"];
}
 
/* =========================
   BUILD PARSE TREE
   Recursively matches grammar symbols to the target string.
   Returns a tree node or null if no match.
========================= */
 
function buildParseTree(grammar, symbol, target) {
  // Terminal: must match exactly
  if (!isNonTerminal(symbol)) {
    return target === symbol ? { symbol, children: [] } : null;
  }
 
  const rules = grammar[symbol];
  if (!rules) return null;
 
  for (const rule of rules) {
    const isEps = rule === "";
    const syms = isEps ? [] : rule.split("");
    const matched = tryMatch(grammar, syms, target);
 
    if (matched !== null) {
      // For epsilon rule show an ε leaf so the tree is readable
      const children = isEps ? [{ symbol: "ε", children: [] }] : matched;
      return { symbol, children };
    }
  }
 
  return null;
}
 
/* =========================
   TRY MATCH
   Matches an array of grammar symbols against a target string.
   Returns an array of child nodes on success, or null on failure.
========================= */
 
function tryMatch(grammar, symbols, target) {
  // Both exhausted → success
  if (symbols.length === 0 && target.length === 0) return [];
 
  // Symbols exhausted but input remains → fail
  if (symbols.length === 0) return null;
 
  // Input exhausted but symbols remain → only ok if all symbols derive ε
  if (target.length === 0) {
    return canDeriveEpsilon(grammar, symbols)
      ? symbols.map(s => ({ symbol: s, children: [{ symbol: "ε", children: [] }] }))
      : null;
  }
 
  const first = symbols[0];
  const rest = symbols.slice(1);
 
  if (!isNonTerminal(first)) {
    // Terminal must match the next character of input
    if (target[0] !== first) return null;
    const restMatch = tryMatch(grammar, rest, target.slice(1));
    if (restMatch === null) return null;
    return [{ symbol: first, children: [] }, ...restMatch];
  }
 
  // Non-terminal: try every rule and every possible split of the input
  const rules = grammar[first] || [];
  for (const rule of rules) {
    const isEps = rule === "";
    const ruleSyms = isEps ? [] : rule.split("");
    const maxSplit = isEps ? 0 : target.length;
 
    for (let split = 0; split <= maxSplit; split++) {
      const part = target.slice(0, split);
      const remaining = target.slice(split);
 
      const subMatch = tryMatch(grammar, ruleSyms, part);
      if (subMatch === null) continue;
 
      const restMatch = tryMatch(grammar, rest, remaining);
      if (restMatch === null) continue;
 
      const children = isEps ? [{ symbol: "ε", children: [] }] : subMatch;
      return [{ symbol: first, children }, ...restMatch];
    }
  }
 
  return null;
}
 
/* =========================
   HELPER: CAN DERIVE EPSILON
   Returns true if every symbol in the array has an epsilon production.
========================= */
 
function canDeriveEpsilon(grammar, symbols) {
  return symbols.every(sym => {
    if (!isNonTerminal(sym)) return false;
    return (grammar[sym] || []).includes("");
  });
}
 
/* =========================
   RENDER PARSE TREE (Text)
   Converts a tree node to an indented text representation.
========================= */
 
function renderTree(node, indent) {
  if (!node) return "";
  let out = indent + node.symbol + "\n";
  for (const child of (node.children || [])) {
    out += renderTree(child, indent + "  |-- ");
  }
  return out;
}
function drawTree(treeData) {
  const container = document.getElementById("treeOutput");
  container.innerHTML = "";

  const width = container.clientWidth || 600;
  const height = 450;

  const svg = d3.select("#treeOutput")
    .append("svg")
    .attr("width", "100%")
    .attr("height", height);

  const g = svg.append("g");

  // zoom + pan
  const zoom = d3.zoom()
    .scaleExtent([0.1, 4])
    .on("zoom", (event) => {
      g.attr("transform", event.transform);
    });

  svg.call(zoom);

  const root = d3.hierarchy(treeData);

  const treeLayout = d3.tree().nodeSize([70, 80]);
  treeLayout(root);

  // links
  g.selectAll(".link")
    .data(root.links())
    .enter()
    .append("path")
    .attr("fill", "none")
    .attr("stroke", "#475569")
    .attr("stroke-width", 2)
    .attr("d", d3.linkVertical()
      .x(d => d.x)
      .y(d => d.y)
    );

  // nodes
  const node = g.selectAll(".node")
    .data(root.descendants())
    .enter()
    .append("g")
    .attr("transform", d => `translate(${d.x},${d.y})`);

  node.append("circle")
    .attr("r", 18)
    .attr("fill", "#0f172a")
    .attr("stroke", "#a855f7")
    .attr("stroke-width", 2);

  node.append("text")
    .attr("text-anchor", "middle")
    .attr("dy", 5)
    .attr("fill", "#f8fafc")
    .text(d => d.data.name === "ε" ? "ε" : d.data.name);
}
function convertToD3Format(node) {
  if (!node) return null;

  return {
    name: node.symbol,
    children: (node.children || []).map(convertToD3Format)
  };
}
 
/* =========================
   MAIN FUNCTION
========================= */
function generate() {
const grammarInput = document.getElementById("grammar").value;
const inputString = document.getElementById("inputString").value.trim();

if (!grammarInput.trim()) {
alert("Please enter a grammar.");
return;
}

if (inputString === "" && !confirm("Target string is empty. Deriving epsilon (ε). Continue?")) {
return;
}

const grammar = parseGrammar(grammarInput);
console.log("Parsed Grammar:", grammar);

const startSymbol = Object.keys(grammar)[0];
if (!startSymbol) {
alert("Could not parse grammar.");
return;
}

// Leftmost
const leftSteps = leftmostDerivation(grammar, startSymbol, inputString);
document.getElementById("leftmostOutput").innerHTML =
leftSteps[0] === "No derivation found"
? "<span style='color:#f87171'>No derivation found</span>"
: leftSteps.map(s => s === "" ? "ε" : s).join(" → <br>");

// Rightmost
const rightSteps = rightmostDerivation(grammar, startSymbol, inputString);
document.getElementById("rightmostOutput").innerHTML =
rightSteps[0] === "No derivation found"
? "<span style='color:#f87171'>No derivation found</span>"
: rightSteps.map(s => s === "" ? "ε" : s).join(" → <br>");

// Parse Tree (D3)
const tree = buildParseTree(grammar, startSymbol, inputString);

if (tree) {
const d3Data = convertToD3Format(tree);
drawTree(d3Data);
} else {
document.getElementById("treeOutput").innerHTML =
"<span style='color:#f87171'>No parse tree could be constructed.</span>";
}
}
