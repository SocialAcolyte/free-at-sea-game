/**
 * The colonist's boats as things in the world: each one drawn at its true size against whoever is at its helm, seen
 * from the water alongside.
 */
import { equal, less, more, truthy } from "../lib/expect.mjs";
import { sleep } from "../lib/game.mjs";

const VESSELS = ["tug", "dinghy", "skiff", "speedboat", "jetski", "sub", "plane"];

/** A Creative colonist out by the wreck on a clear midday sea. */
const creative = async (ctx) => {
	const game = await ctx.open();
	await game.begin({ play: "Colonist", mode: "Creative", name: "Mara Voe" });
	await game.call(`g.testOpening(true)`);
	await game.waitFor(`d.body.opened >= 4 && !d.saga.telling`, { what: "the opening to be over" });
	await game.call(`[g.setWeather("Clear"), g.testNight(0.3), g.testGo("wreck"), g.testRun(0.5)]`);
	return game;
};

/** Puts the view off a boat's beam (`side` units out, `up` units up), looking at its middle. */
const alongside = async (game, side, up, ahead = 0) => {
	const [boat, drift] = [await game.g(`d.boat`), await game.g(`d.drift`)];
	const [fx, fz] = [Math.cos(boat.heading), Math.sin(boat.heading)];
	const [x, z] = [boat.x + drift.x, boat.z + drift.z];
	await game.call(`[g.testEye(${x - fz * side + fx * ahead}, ${up}, ${z + fx * side + fz * ahead}, ${x}, ${up * 0.3}, ${z}), g.testRun(0.05)]`);
	await sleep(250);
	return boat;
};

export default [
	{
		name: "sizes",
		about: "Each boat seen from alongside, with the colonist at its helm: for looking at how big it is against a person",
		timeout: 180000,
		async run(ctx) {
			const game = await creative(ctx);
			for (const id of VESSELS) {
				await game.call(`g.testVessel("${id}")`);
				await game.call(`[g.setAbove(true), g.testDrive(0, 0), g.testRun(0.6), g.testDrive(null)]`);
				await alongside(game, id === "tug" ? 2.2 : 1.1, id === "tug" ? 0.7 : 0.35);
				await game.page.screenshot(`test-results/shots/size-${id}.png`);
			}
			// The sub close to, from forward of her beam: the pilot is seen through the sphere.
			await game.call(`g.testVessel("sub")`);
			await game.call(`[g.setAbove(true), g.testDrive(0, 0), g.testRun(0.6), g.testDrive(null)]`);
			await alongside(game, 0.45, 0.3, 0.35);
			await game.page.screenshot("test-results/shots/size-sub-close.png");
			await game.call(`g.testEye()`);
		},
	},
	{
		name: "lean",
		about: "Through their eyes at a helm the view leans as the boat does, gently: with the sailboat heeled to the wind, and with a swell under her",
		timeout: 120000,
		async run(ctx) {
			const game = await creative(ctx);
			await game.call(`[g.setWeather("Windy"), g.testVessel("dinghy")]`);
			// Under sail at a cruise, not flat out: flat out lifts the view above.
			await game.call(`[g.setAbove(false), g.testLook(0), g.testDrive(0, 0.6), g.testRun(6)]`);
			await sleep(400);
			const tilt = await game.g(`d.helm.tilt`);
			more(tilt, 0.02, "the view heeled with her");
			less(tilt, 0.35, "and no further than gently");
			await game.page.screenshot("test-results/shots/lean-dinghy.png");
			await game.call(`[g.testVessel("tug"), g.setAbove(false), g.testLook(0), g.testDrive(0, 0), g.testRun(1)]`);
			await game.call(`[g.setAbove(true), g.testRun(1)]`);
			await sleep(300);
			less(await game.g(`d.helm.tilt`), 0.2, "from above the view is level again");
			await game.call(`g.testDrive(null)`);
		},
	},
	{
		name: "peers",
		about: "Another player out in a boat is drawn with themself at its helm, in the same pose as the colonist at their own: standing at a wheel, sitting at a tiller or a stick",
		timeout: 180000,
		async run(ctx) {
			const game = await creative(ctx);
			for (const id of ["tug", "dinghy", "skiff", "sub"]) {
				await game.call(`g.testVessel("${id}")`);
				await game.call(`[g.setAbove(true), g.testDrive(0, 0), g.testRun(0.4), g.testDrive(null)]`);
				const [boat, drift] = [await game.g(`d.boat`), await game.g(`d.drift`)];
				// Alongside, a boat's length off the beam, heading the same way.
				const off = id === "tug" ? 1.3 : 0.6;
				const [x, z] = [boat.x + drift.x - Math.sin(boat.heading) * off, boat.z + drift.z + Math.cos(boat.heading) * off];
				await game.call(`[g.testPlant([{ id: "friend", name: "Ben Shoal", x: ${x}, y: 0, z: ${z}, heading: ${boat.heading}, vessel: "${id}", tint: [0.2, 0.6, 0.9] }]), g.testRun(0.4)]`);
				// Peers are drawn by the page's own frames, as the network is heard.
				await sleep(400);
				const seen = await game.call(`g.testPeers().peers`);
				equal(seen.length, 1, "the friend is drawn");
				equal(seen[0].kind, id, `the friend out in the ${id}`);
				truthy(seen[0].crew, `someone at the helm of the friend's ${id}`);
				// From the colonist's other side, so both boats are in the picture, the friend's beyond.
				await alongside(game, id === "tug" ? -2.6 : -1.1, id === "tug" ? 0.9 : 0.45);
				await game.page.screenshot(`test-results/shots/peer-${id}.png`);
				await game.call(`[g.testPlant([]), g.testRun(0.2)]`);
				await sleep(200);
			}
			await game.call(`g.testEye()`);
		},
	},
];
