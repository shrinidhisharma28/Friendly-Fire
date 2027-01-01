import words from './dictionary.json' with { type: 'json' }
export const dictionary = new Set(words)
export const targets =
  'apple beach berry black brave bread brush cedar chair chalk charm chess chili clock cloud coral crane crash dance dream drink drive eagle earth elbow field flame flash fruit glass grape grass green heart honey house jelly juice lemon light lotus lucky mango melon metal money mouse movie music night ocean olive paint panda paper peach pearl piano pilot pizza plant plate power queen quiet radio river robot round scale scarf scene shell shirt shock shore skate smile snake solar sound space spark spice spoon sport squid stage stone storm sugar table tiger toast tower train truck water whale wheel white world youth zebra angle aisle alone alley arrow arena bacon baker beach beard bench bingo blaze block bloom brain brick broom cabin camel canal candy cargo chain chase cheap check chest choir cider climb clown coast comet couch cream crown daily dairy dance delta dress earth enjoy fence first floor flute focus force frost giant ghost glove grand guitar happy horse hotel image ivory knife laugh layer learn magic match medal merry model motor mouth nurse onion order party peace plane plush point price pride prize raven reach ready reply right roast round route sauce sharp sheep sleep smart smoke solid speed steel story straw sweet sword teach thank tiger today trail treat trust tulip unity value video waste wheat whole woman write'
    .toUpperCase()
    .split(' ')
    .filter((x) => dictionary.has(x))
export const categories: Record<string, string> = {
  Animals:
    'dolphin tiger elephant otter penguin giraffe leopard raccoon zebra monkey whale kangaroo squirrel koala jaguar rabbit buffalo cheetah',
  Countries:
    'india morocco brazil mexico japan poland finland canada italy egypt france nepal spain argentina germany australia portugal',
  Sports:
    'cricket volleyball badminton football hockey tennis archery swimming cycling boxing rugby baseball fencing rowing skiing marathon',
  Technology:
    'computer network keyboard processor memory browser software algorithm compiler database server internet printer monitor router satellite',
  Food: 'pasta cheese pizza bread noodles potato carrot broccoli tomato mango sandwich popcorn chocolate burger cucumber curry pancake',
  Movies:
    'inception titanic interstellar dune avatar jaws frozen alien cars gravity speed rocky up gladiator coco encanto',
  Vocabulary:
    'garden bicycle sunset school thunder crystal forest window journey mountain village island rainbow planet mirror candle umbrella',
}
