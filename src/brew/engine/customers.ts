// Khách: đến theo maxCustomers, sốt ruột, bỏ đi, biến mất sau khi nhận ly (spec §5.2, §5.5).
import { ARRIVAL_GAP_MS, IMPATIENT_AT, LEAVE_ANIM_MS } from "./config";
import { emit, newId, penalize, removeCup, type Ctx } from "./ctx";
import { drawRecipe, makeOptions, toScoops } from "./orders";
import { resolveRecipe } from "../../recipes/resolve";
import { pick } from "./rng";
import type { Customer } from "./types";

export const isActive = (x: Customer) =>
  x.state === "ordering" || x.state === "waiting";

export function tickCustomers(c: Ctx) {
  const s = c.s;

  // Khách đã xong (nhận ly/bỏ đi) biến mất cùng đơn và ly dở của họ.
  for (const x of s.customers) {
    if (x.doneAt === undefined || s.now - x.doneAt < LEAVE_ANIM_MS) continue;
    for (const k of s.cups) if (k.orderId === x.orderId) removeCup(c, k.id);
    s.orders = s.orders.filter((o) => o.id !== x.orderId);
  }
  s.customers = s.customers.filter(
    (x) => x.doneAt === undefined || s.now - x.doneAt < LEAVE_ANIM_MS
  );

  s.customers = s.customers.map((x) => {
    if (!isActive(x)) return x;
    const waited = s.now - x.arrivedAt;
    if (waited >= x.patienceMs) {
      penalize(c, "customer_left");
      emit(
        c,
        { type: "say", customerId: x.id, situation: "leave" },
        { type: "sfx", name: "angry" }
      );
      return { ...x, state: "left", mood: "angry", doneAt: s.now };
    }
    if (waited >= IMPATIENT_AT * x.patienceMs && x.mood === "calm") {
      emit(c, { type: "say", customerId: x.id, situation: "waitLong" });
      return { ...x, mood: "impatient" };
    }
    return x;
  });

  const active = s.customers.filter(isActive).length;
  if (active < s.config.maxCustomers && s.now >= (s.nextArrivalAt ?? 0))
    spawnCustomer(c);
}

function spawnCustomer(c: Ctx) {
  const s = c.s;
  const recipe = drawRecipe(c);
  if (!recipe) return;
  const doses = s.toppingDoses ?? [];
  const options = makeOptions(
    c.rng,
    recipe,
    doses,
    s.config.addonRate,
    s.config.specials
  );
  const ids = s.characterIds ?? { regular: [], special: [] };
  const special =
    ids.special.length > 0 && c.rng.next() < 1 / s.config.specialEvery;
  const pool = special ? ids.special : ids.regular;
  const present = new Set(s.customers.map((x) => x.characterId));
  const free = pool.filter((id) => !present.has(id));
  const characterId = pool.length
    ? pick(c.rng, free.length ? free : pool)
    : "khach";

  const customerId = newId(c, "c");
  const orderId = newId(c, "o");
  s.orders = [
    ...s.orders,
    {
      id: orderId,
      recipeId: recipe.id,
      options,
      customerId,
      labelPrinted: false,
      steps: toScoops(resolveRecipe(recipe, options, doses), doses),
    },
  ];
  s.customers = [
    ...s.customers,
    {
      id: customerId,
      characterId,
      special,
      state: "ordering",
      mood: "calm",
      arrivedAt: s.now,
      patienceMs: s.config.patienceMs,
      orderId,
    },
  ];
  const [lo, hi] = ARRIVAL_GAP_MS;
  s.nextArrivalAt = s.now + lo + Math.floor(c.rng.next() * (hi - lo));
  emit(
    c,
    { type: "say", customerId, situation: "arrive" },
    { type: "sfx", name: "arrive" }
  );
}
