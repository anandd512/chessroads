# Chess pieces

The pieces on every board in ChessRoads (website and iPhone/iPad app) are the **Cburnett** set from Wikimedia Commons:
https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces

- Author: Cburnett (https://commons.wikimedia.org/wiki/User:Cburnett), 2006
- Files: `Chess_klt45.svg`, `Chess_qlt45.svg`, `Chess_rlt45.svg`, `Chess_blt45.svg`, `Chess_nlt45.svg`, `Chess_plt45.svg`
  and the dark versions `Chess_kdt45.svg` … `Chess_pdt45.svg`
  (for example https://commons.wikimedia.org/wiki/File:Chess_klt45.svg)
- The author offers these files under any of GFDL 1.2+, CC BY-SA 3.0, the 3-clause BSD licence and GPL v2+.
  ChessRoads uses them under the **3-clause BSD licence** below.
- Changes made: the XML header and DOCTYPE removed, a `viewBox` added so the pieces scale, `style` attributes turned into
  presentation attributes, and whitespace removed. The shapes are unchanged. The result is the `PIECES` map in
  `index.html`, which `mobile/scripts/extract-content.mjs` copies to `mobile/src/content/pieces.json`.

## Licence (3-clause BSD)

Copyright (c) 2006, Cburnett
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following
   disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following
   disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote
   products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
