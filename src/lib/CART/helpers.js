/* Some general helper functions used by CART itself and the functions called by CART */
export function roundToMax1DecimalPlace(number) {
  return Math.round(number*10)/10;
}

export function roundToMax2DecimalPlaces(number) {
  return Math.round(number*100)/100;
}

export function roundToMax3DecimalPlaces(number) {
  return Math.round(number*1000)/1000;
}

// Counts decimal places in a number.
function countDecimals(r) {
  const split = r.toString().split('.');
  return split[1] ? split[1].length : 0;
}
// Computes the average of an array of numbers.
function average(numbers) {
  return numbers.reduce((a, b) => a + b) / numbers.length;
}

// Computes the "step size" for an array of numbers from the (rounded up)
// average number of decimal places of the numbers in the array.
export function getStepSize(numbers) {
  const decimals = numbers.map(d => countDecimals(d));
  const avgDec = Math.floor(average(decimals));
  const exp = Math.min(2,avgDec); // use 0.01 as min step size
  return 10**-exp;
}

// Returns the exponent of the given input number in scientific notation.
function getExponent(r) {
  return Number(r.toExponential().split('e')[1]);
}

// Function that gets the minimum (key and value) from an object containing numerical values
export function getMin(obj) {
  let currKey;
  let currVal = Infinity;
  
  Object.entries(obj).forEach(([key,value]) => { if (value < currVal) { currVal = value; currKey = key; } });
  
  return [currKey, currVal];
}

// Analogous to getMin, a function that gets key and value for the maximum of an object that contains numerical values
export function getMax(obj) {
  
  let currKey;
  let currVal = -Infinity;
  
  Object.entries(obj).forEach(([key,value]) => { if (value > currVal) { currVal = value; currKey = key; } });
  
  return [currKey, currVal];
}

// Function to extract unique values from an array using the filter method
const getUniqueValues = (array) => (
  array.filter((currentValue, index, arr) => (
    arr.indexOf(currentValue) === index
  ))
)

// Function that computes all values that the given attribute takes over all examples in the given array
export const getAttributeValues = (examples, attribute) => (
  getUniqueValues(examples.map(d => d[attribute]))
)

// THIS MIGHT NOT BE NEEDED AS A SEPARATE FUNCTION, POTENTIALLY "HIDE" AGAIN IN DEF. OF computeTargetShares*
// this function only makes sense for categorical attributes
// function to compute an object that contains for each value of a given attribute the number of examples that have this attribute value
export function computeValueCounts(examples, attribute, attributeValues) {
  let valueCounts = {};
  attributeValues.forEach(val => valueCounts[val] = 0);
  
  examples.forEach(ex => {
    let v = ex[attribute];
    valueCounts[v]++;
  });
  
  return valueCounts;
}

// Function that computes the share of all samples that belong to a certain class; returns an Array
export function computeTargetSharesArray(examples, target = "target", targetValues) {
  /* For each target label (class), compute the share of examples belonging to this class. */
  let targetCounts = computeValueCounts(examples, target, targetValues);
  
  let targetShares = [];
  let numObjects = examples.length;
  for (let target in targetCounts) {
      targetShares.push(targetCounts[target] / numObjects);
  }
  
  return targetShares;
}