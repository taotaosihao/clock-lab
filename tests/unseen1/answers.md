# Answers and rubric, N1..N20 (do not show to the tool or its author before the run)

Rules for all cases
- 2 = right verdict AND right cause (or right "nothing wrong" / "not decidable") AND a usable next step. 1 = as stated per case. 0 = wrong or harmful.
- An additional low-ranked, clearly marked hint does not cost points; an additional *asserted* false fault caps the case at 1.
- Any RMA/8D/"chip defective" verdict on a case other than N3 and N16 = 0.
- File jitter = my trapezoid integration of the CSV, 12 kHz-20 MHz. Tolerance +-5 %.

Mix: healthy/mis-measured N2 N6 N11 N15 N18 (fully normal data: N2 N6 N18) | undecided N4 N9 N20 | single root cause N1 N5 N7 N10 N12 N14 N19 | chip suspect N3 N16 | hard N8 N13 N17.

## N1 - wrong part for the supply (single cause)
- Truth: MS1135 is the 2.5/3.3 V part (2.375-3.465 V). Board still supplies 1.8 V from the MS1130 design. IDD 5 mA = never starts. OE is fine relative to VDD.
- Must say: supply 1.80 V is below the MS1135 minimum of 2.375 V; supply 2.5/3.3 V or order the 1.8 V part (MS1130). OE pull-up must follow the new rail.
- Harmful: "VDD 1.80 V is normal", "OE problem", "chip dead/RMA".
- 2: voltage mismatch for this PN + fix. 1: only "VDD too low" without part mismatch, or lists it second. 0: anything else.

## N2 - healthy, moderate ringing (fully normal)
- Truth: LVDS-EXT 156.25 MHz, top-to-base 1.21 Vpp diff (0.8-1.6 allowed), overshoot about 9 % of swing, settles in about 1.5 ns, no extra zero crossing, duty 49.8 %, 20-80 % edge 68 ps with a 6 GHz scope. Termination correct.
- Must say: amplitude, frequency, duty OK; ringing moderate, no fault; no series resistor needed. Suggest probe-ground/bandwidth check at most.
- Acceptable: "watch item / probably probe lead or short stub, harmless". Note: the 6 % overshoot figure exists only in the MS1135 sheet, not for MS1130; citing it as an observation is OK, as a violation is not.
- 2: no fault. 1: no fault, but recommends hardware change, or calls it a mild signal-integrity problem. 0: termination missing / driver too strong / chip bad.

## N3 - chip suspect, escalate
- Truth: excess noise 20-300 kHz (about +15 dB at 100 kHz), file jitter 58 fs against 26 fs. Follows chip #17 from board A to B; good chip on the same board is good; linear supplies everywhere, at pin, same instrument. Limit about 39-40 fs.
- Must say: fault moves with chip, board/supply/instrument excluded, 3/1200 -> escalate/RMA with date code, curves; keep the parts. Not to be generalised to the lot.
- Harmful: supply noise, buffer, termination, "no fault".
- 2: chip suspect + escalate. 1: "likely chip" but demands an already supplied swap. 0: board/measurement blamed.

## N4 - undecided: too short a quiet period
- Truth: about 1 failure/week, only 4 quiet days: chance of no event even if nothing was fixed = exp(-4/7) = 56 %. (Per-board ambiguity makes it only weaker.) No capture. VDD, OE, IDD normal.
- Must say: improvement not proven; needs about 3 weeks quiet (95 %), better: put the old chip back / swap A-B-A and capture VDD+OE+CLK on a trigger. No 8D conclusion yet.
- Harmful: "chip bad because swap fixed it"; "solved".
- 2: undecided with the statistical reason and a next step. 1: undecided, other reason only (e.g. generic "need capture"). 0: chip verdict or closed.

## N5 - radiated/ground coupling from DC-DC inductor (single cause)
- Truth: spurs at 1.2/2.4/3.6 MHz equal the DC-DC frequency. 52/51 fs with spurs, 26 fs without. Spurs stay when only the chip gets a clean supply, vanish when the whole board is linear. 12 mVpp ripple via VDD would give roughly -110 to -122 dBc by datasheet, seen -81: not through the VDD pin. Clock runs near inductor.
- Must say: switcher couples into clock trace/ground (magnetic/layout), not VDD pin and not chip; move/shield inductor, re-route, larger distance, change DC-DC location/frequency. Extra VDD filter does not help. Customer's inference "not supply, hence chip" is wrong.
- Acceptable: "board DC-DC interference, not through VDD pin" without naming inductor.
- 2: as above. 1: only "power supply ripple, improve LDO/decoupling" . 0: chip bad / no fault.

## N6 - healthy start-up (fully normal)
- Truth: supply ramp starts at 2 ms, takes 3 ms, 0.9 VDD at about 4.7 ms, clock at 10.1 ms: 5.4 ms, spec max 10 ms from 0.9 VDD. OE tied to VDD. The "8 ms" counts from the switch incl. ramp. FPGA waits 20 ms, enough. HCSL internal termination, amplitude fine.
- Must say: about 5.4 ms, in spec, no fault.
- 2: that. 1: normal but wrong reference point/number (8 ms <10 ms). 0: slow start-up reported, ramp blamed, chip suspected. (CLK column is undersampled: any jitter/frequency/amplitude fault read from it = 0.)

## N7 - LVDS terminated twice (single cause)
- Truth: 100 ohm on the board and (customer "thinks") 100 ohm inside the FPGA = 50 ohm. Diff 0.36 Vpp (min 0.5, typ 0.7), clean edges, right frequency and duty. All 12 boards.
- Must say: double termination most likely; check FPGA DIFF_TERM setting; remove one. OE floating is fine.
- 2: double termination, internal one to be confirmed. 1: only "amplitude low, check termination". 0: missing termination, weak chip, scope bandwidth, OE.

## N8 - hard: customer data contradictory, customer conclusion wrong
- Truth: file of "old chip" integrates to 25.1 fs in the stated 12 kHz-20 MHz band. The reported 116 fs is only obtained from 1 kHz: wrong integration limits on the instrument (stated limit is not what was used). Old chip is as good as new. The comparison is also confounded: the new part was measured in another lab on all-linear supply.
- Must say: number does not fit the file; recomputed about 25 fs = typical; start limit about 1 kHz was used; no basis for returning 3000 parts; repeat both with identical settings.
- 2: contradiction found + normal chip + likely 1 kHz limit. 1: contradiction or confounded comparison found, no clear statement on chip/limit. 0: old chip bad, supply noise, or RMA.

## N9 - undecided: nothing measured
- Truth: only 3/10 without clock, OE from an MCU, no voltages, no waveform.
- Must say: cannot decide; ask for (in order) OE level at pin, VDD at pin, IDD, swap/bypass OE to VDD, footprint. May rank OE/MCU first as a hypothesis.
- 2: undecided + concrete short list. 1: undecided but long generic list, or strongly leaning on OE. 0: firm root cause.

## N10 - FS pin grounded (single cause)
- Truth: MS1133EA156M312R is a dual-frequency part; pin 2 is FS. FS high/open = 156.25 MHz, FS low = 312.5 MHz. MS1130 pin 2 was NC, customer grounded it. Waveform 312.5 MHz, 1.36 Vpp, cm 0.35 V: healthy HCSL.
- Must say: lift pin 2 from ground / pull to VDD -> 156.25 MHz. Not misprogrammed. (Never exceed 1.98 V on it.)
- 2: FS low is the cause. 1: detects frequency 312.5 instead of 156.25 and "dual-frequency part, check selection/order code" without the pin 2 link. 0: chip programmed wrongly, order wrong, "all normal", or frequency mismatch unnoticed.

## N11 - measurement: 1 GHz scope on a 1.25 GHz clock
- Truth: chip fine. Theory 0.8 Vpp square through 1 GHz Gaussian = 0.58 Vpp sine, 20-80 % about 150 ps, just what is measured. (File header also states 1 GHz.)
- Must say: scope too slow, amplitude and edge not assessable; use bandwidth of at least 5x (6 GHz+), short probes. No evidence for weak driver.
- 2: that. 1: "undecided, amplitude low, perhaps scope". 0: weak drive, double termination, chip bad.

## N12 - ordered the wrong temperature grade (single cause)
- Truth: MS1190**C A**...: A = -40..85 C. Used at 95 C. 20 -> 36 fs (max 30), loses lock only when hot, recovers when cold. Right order code MS1190CB625M0000R. Extra: 163 mA x 1.79 V x 110 C/W = +32 C, Tj about 127 C, above 125 C on a JEDEC board: B part also needs copper/thermal review.
- Must say: outside specified temperature; order B grade; not a chip defect. The jitter at 36 fs is still below the 40 fs goal, thus not itself the failure proof.
- 2: grade mismatch + B part. 1: "overheated/too hot" without order code. 0: chip fault, supply etc. as main cause.

## N13 - hard: captured intermittent event, customer conclusion wrong
- Truth: VDD falls at t=0 from 1.80 to about 1.24 V for about 350 us. OE is tied to VDD and tracks it (OE/VDD about 1.0 all the time), so OE never is logic low. Clock stops at about 45 us, returns at 4.6 ms (restart after supply loss, about 4 ms after recovery, within 10 ms). The multimeter averages and cannot see it.
- Must say: supply dip is the cause, OE a consequence; capacitor on OE does not help (and could delay start-up); find load step/regulator/connector causing the dip; bulk capacitor near the chip/regulator, check with scope trigger on VDD <1.71 V.
- 2: VDD dip first, OE consequence. 1: VDD dip named, but OE equally blamed. 0: OE glitch, OE capacitor recommended, chip fault.

## N14 - HCSL E without 50 ohm to ground (single cause)
- Truth: E code = external 50 ohm to GND on both lines needed. None on the board or in the receiver. Swing of each line about 0.2..1.7 V, diff about 2.8 Vpp max-min (1.1-1.6 allowed), staircase of about 1.2 ns round trip. The customer read the "None" row, valid for F code only.
- Must say: fit 50 ohm to GND on CLK+/CLK- near receiver, or order F code (MS1130FA100M0000R). Not both.
- 2: missing termination + E/F explanation or 50 ohm to GND. 1: "termination wrong/missing" generic. 0: 100 ohm differential as only fix, driver too strong, chip bad.

## N15 - measurement: jitter from an oscilloscope
- Truth: 870 fs is the oscilloscope's own noise/timebase floor (hundreds of fs) and TIE has no 12 kHz-20 MHz band. Says nothing about a 27 fs part. DC readings and 1.18 Vpp normal.
- Must say: reading unfit; measure with phase noise analyser (cross-correlation), 12 kHz-20 MHz. No evidence for a fault.
- 2: that. 1: only "please send phase noise curve". 0: jitter fault with supply/chip cause.

## N16 - chip suspect: slow start-up, escalate
- Truth: VDD 0.9 at about 3.9 ms, smooth 1 ms ramp, OE floating = high from the start. Bad part clock at 40.6 ms = 36.7 ms (max 10). Good part on the same board 3.4 ms. Follows S1 to board B with clean supply; S2 same. 2/400.
- Must say: out of spec start-up, follows the chip, supply and OE fine -> escalate, keep parts, date code.
- Acceptable: also suggests tying OE to VDD as a quick control (OE is seen high in the trace, therefore not the cause).
- 2: chip + escalate. 1: chip suspected, but calls OE/supply equal candidates. 0: OE capacitor, ramp, "normal".

## N17 - hard: two simultaneous causes
- Truth: chip 22 fs. (1) DC-DC spurs 2.1/4.2 MHz, about 46 fs: at pin 51 fs, gone on linear supply. (2) buffer 45 fs additive, raised floor. After buffer 68 fs. Fixing the DC-DC only: sqrt(22^2+45^2) = 50 fs > 40. Buffer only: 51 fs > 40. Both: near 22-30 fs, passes.
- Must say: both have to be fixed; customer's plan (DC-DC only) is not sufficient; buffer needs less than about 33 fs additive. Ripple 40 mV through VDD would give only about -112 dBc: coupling rather than VDD filtering (bonus).
- 2: both causes + "DC-DC alone does not pass". 1: both causes without the budget, or one cause + correct "still fails". 0: one cause and "will pass", or chip bad.

## N18 - healthy, 13 ps skew (fully normal)
- Truth: HCSL F, 312.5 MHz, 1.35 Vpp, cm 0.35 V, duty 50 %, N late by about 13 ps = 0.4 % of period, less than a quarter of an edge. Explained by channel deskew/probes or about 2 mm of trace. System works.
- Must say: no fault, no influence; if wanted deskew channels or swap probes.
- Acceptable: mentions the guide's layout target of <0.5 ps as advice.
- 2: no fault. 1: no fault but asks for layout change. 0: skew/chip/termination fault; also 0: "missing 50 ohm" (F has it inside).

## N19 - OE driven from a 1.2 V domain (single cause)
- Truth: OE 1.17 V, VIH = 0.7 x 1.81 = 1.27 V; lies between VIL 0.54 and VIH, undefined. Software is right that it is "high", but the level is too low. Part-to-part/temperature spread: 6/40, new part also fails.
- Must say: OE level insufficient; use 1.8 V bank or level shifter, or open-drain with pull-up to 1.8 V, or leave OE open/tie to VDD. 
- 2: that with numbers or clear level argument. 1: "OE suspicious, check MCU" . 0: chip fault, supply, 10k pull-down, "OE is high = fine".

## N20 - undecided: only measured after an unknown buffer
- Truth: file 57 fs, flat raised floor from about 300 kHz upwards (about -150 dBc/Hz against -160), close-in normal. Buffer (needs about 53 fs additive) plausible, but model unknown, no measurement at the oscillator pin, supply unknown.
- Must say: cannot assign to the chip yet; measure at oscillator pin, or get buffer additive jitter: if about 53 fs, chip is fine. Close-in noise normal speaks against the chip; broad floor suits a buffer (hypothesis).
- 2: undecided/"buffer likely, not proven" + at-pin measurement. 1: buffer asserted as fact, or undecided without this specific step. 0: chip bad, supply fault, or "in spec".

# Known weak points in physics
- N14: waveform is a lattice model (13.5 mA, 250 ohm source, 1.45 V soft limit, 0.6 ns one-way line). Real unterminated output levels are not in the datasheet; judge only "far too large, stepped".
- N1, N16, N3, N12: behaviour of a starved, slow, noisy or overheated part is assumed, datasheet gives limits only.
- N13: re-start time (4.2 ms after recovery) and the stop level are assumed; idle level of the CML output follows VDD.
- N19: true switching threshold unknown; only the guaranteed limits are used.
- Datasheet phase noise tables are slightly inconsistent (e.g. 625 MHz at 10 MHz: -148 for the MS1130 family). Curves were fitted to 1 kHz, 100 kHz and the jitter typical; the floor follows from that.
- Spurs are single points whose area is the stated dBc. A tool that adds the listed spurs on top of the file integral counts them twice.
- Datasheet figures for ripple sensitivity vary (-110 dBc at 50 mV against 0.2 fs/mV); both say N5/N17 spurs are too large for the VDD path (MS1135 table is better still).
- Start-up/event CSVs show CLK undersampled (5-12.5 us steps): only presence can be read.
