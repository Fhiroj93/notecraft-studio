import { blankDoc } from "./io/db";
import { parseMarkdown } from "./model/markdown";
import type { Doc } from "./model/types";
export const SAMPLE = `# How the internet delivers a page

DEFINITION: A **protocol** is a set of rules that two computers follow so that they understand each other.

When you open a website, your browser first finds the server's address, then opens a ==connection==, and only then asks for the page.

## Opening a TCP connection

FLOW:
Client sends SYN -> Server replies SYN-ACK -> Client sends ACK -> Reply arrived? -> [Yes] Connected
Reply arrived? -> [No] Client sends SYN

IMPORTANT: Data can only be sent after all three steps. This is called the ++three-way handshake++.

## TCP and UDP

| | TCP | UDP |
|---|---|---|
| Connection | Needed first | Not needed |
| Order | Kept | Not guaranteed |
| Speed | Slower | Faster |
| Used for | Web, email, files | Calls, games, video |

KEY POINT: Choose TCP when every byte matters. Choose UDP when being late is worse than losing a little.

## How much fits on the wire

The time to send a file depends on its size $S$, the bandwidth $B$ and the round trip time:

$$
T = \\frac{S}{B} + \\mathrm{RTT}
$$

EXAMPLE: A 5 MB photo on a 20 Mbps link needs $\\frac{40}{20} = 2$ seconds, plus one round trip.

## Try it yourself

\`\`\`python
import socket

s = socket.create_connection(("example.com", 80))
s.sendall(b"GET / HTTP/1.0\\r\\nHost: example.com\\r\\n\\r\\n")
print(s.recv(200).decode())
\`\`\`

## The layers at a glance

MINDMAP:
TCP/IP model
  Application
    HTTP
    DNS
  Transport
    TCP
    UDP
  Internet
    IP
  Link
    Ethernet
    Wi-Fi

INTERVIEW QUESTION: Why does TCP need three steps and not two?

SUMMARY: A connection is agreed in three steps, data is numbered so it can be put back in order, and anything lost is sent again.
`;
export const makeDoc = (title: string, text: string, template?: string): Doc => { const p = parseMarkdown(text), d = blankDoc(title, template); return { ...d, ...(p.blocks.length ? { blocks: p.blocks } : {}) }; };
let cached: Doc | undefined;
export const sampleDoc = (): Doc => (cached ??= makeDoc("Computer networks", SAMPLE, "ruled-blue"));
export const DEMO = `# Photosynthesis

DEFINITION: Photosynthesis is how plants turn light into food.

$$6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2$$

FLOW: Sunlight -> Chlorophyll -> Sugar -> Growth

- Happens in the **chloroplast**
- Needs ==light, water and carbon dioxide==
- Gives off oxygen

IMPORTANT: The light reactions happen first.
`;
