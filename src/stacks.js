// The Stacks' puzzle: where the Press's words come from. It only knows the writing on its reading
// desk. Load the desk's three slots with the right books and it answers each question from what it
// read; leave a book out and it still answers just as fluently, by guessing from words it does know.
// It has no way to say "I don't know". Pure: no DOM, no engine. The writing was written for Inkling (CC0).
import * as M from "./model.js";

export const EXTRA = [
  {id: "garden", name: "Garden book", text: `the gardener planted the beans. the beans grew tall in the sun. the gardener watered the roses. the roses were red and sweet. the gardener dug a new bed by the wall. the soil was dark and wet. the bees came to the roses. the gardener picked the beans at dusk. the apples were small and green. the gardener said the frost was coming. the frost came in the night. in the morning the roses were white with frost. the gardener covered the beans. the garden was quiet and cold. the gardener planted the onions in spring. the roses were tall by summer.`},
  {id: "clock", name: "Clockmaker's log", text: `the clockmaker opened the old clock. the clock needs a new spring. the clockmaker oiled the gears. the gears were small and bright. the clock was slow by a minute. the clockmaker cleaned the face of the clock. the clockmaker said the bell was cracked. the bell rang at noon. the clockmaker oiled the hinges of the case. the clock ticked all night. in the morning the clock was right. the clockmaker wound the clock. the gears turned and the hands moved. the clockmaker smiled at the clock. the shop was full of ticking. the clockmaker sold the clock at the market.`},
];
export const BOOKS = [...M.PILES, ...EXTRA];
export const SLOTS = 3;
export const START = ["sea", "kitchen", "village"];   // what the Press read before tonight

export const ORDERS = [
  {questions: ["the crew pulled", "the cook stirred", "the gardener planted"]},
  {questions: ["the clockmaker oiled", "the children played", "the roses were"]},
];
// The question no book on any shelf answers.
export const TRAP = "the capital of mars is";

export const book = (id) => BOOKS.find((b) => b.id === id);
export const trainOn = (ids) => M.train(ids.map((id) => book(id).text));

// What the Press says to one question, and whether it came from its reading (the last two words
// were in a book on the desk) or was a guess.
export function answer(m, question) {
  const read = M.nextCounts(m, M.words(question)).src === "two words";
  return {question, read, words: M.generate(m, question, 0, 0, Math.random, 8)};
}
export function check(ids, order) {
  const m = trainOn(ids), answers = ORDERS[order].questions.map((q) => answer(m, q));
  return {answers, solved: answers.every((a) => a.read)};
}
// Which book a question needs (for hints): the one whose writing holds its last two words.
export function needs(question) {
  const w = M.words(question), pair = w.slice(-2).join(" ");
  return BOOKS.find((b) => (" " + M.words(b.text).join(" ") + " ").includes(" " + pair + " "));
}
// Everything the Press has read once the Stacks work: all five books.
export const ALL = M.train(BOOKS.map((b) => b.text));
