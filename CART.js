/* Decision Tree Algorithm - Final Version
 * CART - Original Tennis Example by Quinlan (1993)
 *
 *
 *
 *
 *
 */

/* Class definitions for Tree and Node
 */
// A class for the nodes within the Tree
class Node {
  // Each node has properties ....... and an ordered list of Node objects that are the children, ordered from leftmost to rightmost child
  constructor(id, feature, featureType, threshold, impurity, samples, value, className){
    this.id = id;
    this.feature = feature;
    this.featureType = featureType;
    this.threshold = threshold;
    this.impurity = impurity;
    this.samples = samples;
    this.value = value;
    this.label = className;
    this.children = [];
  }
}

// Tree class (multiple children, not necessarily binary)
class Tree {
  constructor(){
      this.root = null
  }
}

/* Some helper functions */

// Function that gets the minimum (key and value) from an object containing numerical values
function getMin(obj) {
  let currKey;
  let currVal = Infinity;
  
  Object.entries(obj).forEach(([key,value]) => { if (value < currVal) { currVal = value; currKey = key; } });
  
  return [currKey, currVal];
}

// helper function to compute the argMin and min from the properties of an object
function getMin1(obj) {
  
  // search for min value in object and return the corresponding property name
  const result = Object.entries(obj).reduce((acc, [key, value]) => {
    acc["min"] = acc["min"] ?  acc["min"][1] < value ? acc["min"] : [key, value] : [key, value];
    return acc;
  }, {});
  
  return result["min"];
}

// helper function to compute the argMin and min from the properties of an object
function getMin_old(object) {
  
  // search for min value in object and return the corresponding property name
  const min = Object.keys(object).reduce((a, k) => Math.min(a, object[k]), Infinity);
  const argMin = Object.keys(object).filter(k => object[k] === min)[0];

  return [argMin, min];
}

// helper function to compute the argMin and min from a Map (minimum value and key thereof)
// returns an array arr where arr[0] = argMin and arr[1] = min
// if there is more than one entry with the minimum value, then only the first one is returned
function getMinMap(map) {
  
  let currKey;
  let currVal = Infinity;
  
  map.forEach((_value, key) => { if (_value < currVal) { currVal = _value; currKey = key; } });
  
  return [currKey, currVal];
}

// Analogous to getMin, a function that gets key and value for the maximum of an object that contains numerical values
function getMax(obj) {
  
  let currKey;
  let currVal = -Infinity;
  
  Object.entries(obj).forEach(([key,value]) => { if (value > currVal) { currVal = value; currKey = key; } });
  
  return [currKey, currVal];
}

// helper function to compute the argMax and max from the properties of an object
// old version, analogous to getMin_old (?)
function getMax_old(object) {
  
  // search for max value in object and return the corresponding property name
  const max = Object.keys(object).reduce((a, k) => Math.max(a, object[k]), -Infinity);
  const argMax = Object.keys(object).filter(k => object[k] === max)[0];

  return [argMax, max];
}

// function to extract unique values from an array using the filter method
getUniqueValues = (array) => (
  array.filter((currentValue, index, arr) => (
    arr.indexOf(currentValue) === index
  ))
)

// function that computes all values that the given attribute takes over all examples in the given array
getAttributeValues = (examples, attribute) => (
  getUniqueValues(examples.map(d => d[attribute]))
)

// THIS MIGHT NOT BE NEEDED AS A SEPARATE FUNCTION, POTENTIALLY "HIDE" AGAIN IN DEF. OF computeTargetShares*
// this function only makes sense for categorical attributes
// function to compute an object that contains for each value of a given attribute the number of examples that have this attribute value
function computeValueCounts(examples, attribute, attributeValues) {
  let valueCounts = {};
  attributeValues.forEach(val => valueCounts[val] = 0);
  
  examples.forEach(ex => {
    let v = ex[attribute];
    valueCounts[v]++;
  });
  
  return valueCounts;
}

// Function that computes the computes the share of all samples that belong to a certain class; returns an Object
function computeTargetSharesObject(examples, targetAttribute = "target", targetAttributeValues) {
  /* For each target label (class), compute the share of examples belonging to this class. */
  let targetCounts = computeValueCounts(examples, targetAttribute, targetAttributeValues);

  let targetShares = {};
  let numObjects = examples.length;
  for (let target in targetCounts) {
      targetShares[target] = targetCounts[target] / numObjects;
  }
  
  return targetShares;
}

// Function that computes the computes the share of all samples that belong to a certain class; returns an Array
function computeTargetSharesArray(examples, targetAttribute = "target", targetAttributeValues) {
  /* For each target label (class), compute the share of examples belonging to this class. */
  let targetCounts = computeValueCounts(examples, targetAttribute, targetAttributeValues);
  
  let targetShares = [];
  let numObjects = examples.length;
  for (let target in targetCounts) {
      targetShares.push(targetCounts[target] / numObjects);
  }
  
  return targetShares;
}

/* Helper functions for calculating the Gini Index, Entropy, etc. */

// helper function to compute entropy of a set of examples w.r.t. the given targetAttribute
function entropy(examples, targetAttribute = "target", targetAttributeValues) {
  
  let tsa = computeTargetSharesArray(examples, targetAttribute, targetAttributeValues);
  
  let entropy = tsa.reduce((acc, d) => acc - (d * Math.log2(d)), 0);
  
  return entropy;
}

// helper function to compute information gain of an attribute on a set of examples w.r.t. targetAttribute
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
function informationGain(examples, attribute, targetAttribute = "target", targetAttributeValues) {
  
  let gain = entropy(examples, targetAttribute, targetAttributeValues);
  const attributeValues = getUniqueValues(examples.map((d) => d[attribute]));
  const splitSubsets = {}; // subsets resulting from splitting examples set on given attribute
  let currSubset = [];
  
  for (const val of attributeValues) {
    // subset of examples that have specific attribute value val
    currSubset = examples.filter((d) => d[attribute] === val); 
    gain -= (currSubset.length / examples.length) * entropy(currSubset, targetAttribute);
    // add currSubset to map of all subsets (splitSubsets)
    if (splitSubsets[val] == undefined) {
      splitSubsets[val] = currSubset;
    }
  }
  const result = {"gain": gain, "split": splitSubsets};
  return result;
}

// helper function to compute the Gini impurity of a set of examples w.r.t. the given targetAttribute
function gini(examples, targetAttribute = "target", targetAttributeValues) {
  
  let tsa = computeTargetSharesArray(examples, targetAttribute, targetAttributeValues);
  
  let gini = tsa.reduce((acc, d) => acc - (d * d), 1);

  return gini;
}

// helper function to compute weighted Gini coefficient of an attribute on a set of examples w.r.t. targetAttribute
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
function weightedGini(examples, attribute, targetAttribute = "target", targetAttributeValues) {
  
  let impurity = 0;
  const attributeValues = getUniqueValues(examples.map((d) => d[attribute]));
  const splitResult = []; // subsets resulting from splitting examples set on given attribute
  let currSubset = [];
  
  for (const val of attributeValues) {
    // subset of examples that have specific attribute value val
    currSubset = examples.filter((d) => d[attribute] === val); 
    impurity += (currSubset.length / examples.length) 
                    * gini(currSubset, targetAttribute, targetAttributeValues);
    // add currSubset to "map" of all subsets (splitResult)
    splitResult.push(currSubset);
  }
  const result = {weightedGini: impurity, splitResult: splitResult};
  return result;
}

/* helper function that determines the best split point for a _given_ continuous-valued attribute
 * on a set of examples w.r.t. categorical targetAttribute (classification tree)
 *
 * new version that does _not_ save impurity and split result for all possible split points but
 * only keeps the current minimum impurity (and the corresponding split point + split result)
 */
function determineOptimalSplit(examples, attribute, targetAttribute = "target", targetAttributeValues) {
  
  // get all values of the (numerical) attribute present in the set of examples, sort them (ascending)
  const attributeValues = getUniqueValues(examples.map((d) => d[attribute])).sort();
  // object bestSplit that saves properties of the best split among the ones considered so far
  let bestSplit = {threshold: null, weightedGini: Infinity, splitResult: null};
  let leftSubset = [], rightSubset = [];

  // do binary splits only, check every val in attributeValues as potential split point
  // (actually instead check midpoint between val and next entry in attributeValues)
  // define subsets as leftChild = { d | d[attribute] <= val } and rightChild = { d | d[attribute] > val }
  
  for (let i = 0; i < attributeValues.length - 1; i++) {
    
    const splitPoint = (attributeValues[i] + attributeValues[i+1]) / 2;
    
    // subsets of examples for left and right child, respectively, defined as above
    leftSubset = examples.filter((d) => d[attribute] <= splitPoint); 
    rightSubset = examples.filter((d) => d[attribute] > splitPoint);
    
    // compute weighted Gini impurity of split at current splitPoint 
    const weightedGini = (leftSubset.length / examples.length) 
                              * gini(leftSubset, targetAttribute, targetAttributeValues) 
                       + (rightSubset.length / examples.length) 
                              * gini(rightSubset, targetAttribute, targetAttributeValues);
    
    // check if impurity is lower than the previous minimum: if yes, update bestSplit accordingly 
    if (weightedGini < bestSplit.weightedGini) {
      bestSplit.threshold = splitPoint;
      bestSplit.weightedGini = weightedGini;
      bestSplit.splitResult = [leftSubset, rightSubset];
    }
  }

  return bestSplit;
}

/* CART Implementation -- Note: there are two more versions in Observable, 
 * numericalCART and categoricalCART, that can only handle the respective 
 * type of attributes that the respective name suggests -- both might not 
 * work properly anymore due to modifications of helper functions that were 
 * not considered / updated in those CART versions.
 */

// CART algorithm: implementation following "The Elements of Statistical Learning"
// handles both numerical (continuous) and categorical attributes

/* 
Parameters:
  - examples: the training examples, 
  - targetAttribute: the attribute whose value is to be predicted by the tree,
  - attributes: list of candidates for best split attribute.
Returns a decision tree that correctly classifies the given examples.
*/
  
function CART(examples, attributes, targetAttribute = "target", targetAttributeValues, nodeId = 0) { 
  
  let root = new Node(nodeId);
  // compute the class distribution for the set of examples (how many examples per target)
  let value = computeValueCounts(examples, targetAttribute, targetAttributeValues);
  // transform value (Object) into Array (since we need that format in JSON file for visualisation later)
  // let valueArray = Object.values(value);
  let remainingAttributes = attributes;
  let optimalSplit;  
  let result;
  
  // if all examples belong to the same class, return the single root node with the appropriate className
  // to check if this is the case, compute the Gini impurity of the set of examples: if 0, then only one class 
  let impurity = gini(examples, targetAttribute, targetAttributeValues);

  if (impurity === 0) { //|| attributes.length === 0 ) { //|| examples.length < 3) {     
    // id = nodeId, feature = undefined, threshold = undefined
    root.impurity = impurity;
    root.samples = examples.length;
    root.value = value;
    root.label = examples[0][targetAttribute];
    root.children = null;
  }
  else {
    // otherwise compute the best split (attribute and split point) and create children:
    const thresholds = {};
    const weightedGinis = {};
    const splitResults = {};

    // iterate through the candidates for best split _attribute_ and compute respective optimal split point
    // (the one that yields the lowest weighted Gini impurity for the resulting children)
    // handle categorical and numerical/continuous attributes differently
    for (const attr of attributes) {
      let split;
      if (attr.type === "categorical") {
        // n-ary splits, where n is the number of values the current categorical attribute can take
        split = weightedGini(examples, attr.name, targetAttribute, targetAttributeValues);
        thresholds[attr.name] = getAttributeValues(examples, attr.name);
      }
      else if (attr.type === "numerical") {
        // binary splits only
        split = determineOptimalSplit(examples, attr.name, targetAttribute, targetAttributeValues);
        thresholds[attr.name] = split.threshold;
      }
      else {
        // throw error
      }
      weightedGinis[attr.name] = split.weightedGini;
      splitResults[attr.name] = split.splitResult;
    }
    // search for min value in impurities and return the corresponding attribute (argMin = result[0])
    // and weighted Gini impurity (min = result[1]) of the split 
    result = getMin(weightedGinis);  
    
    // id, feature, threshold, impurity, samples, value, className
    root.feature = result[0];
    root.featureType = attributes.find(a => a.name === result[0]).type
    root.threshold = thresholds[result[0]];
    root.impurity = impurity;
    root.samples = examples.length;
    root.value = value;
    root.label = getMax(value)[0];

    // in case of split on categorical attribute: remove it from attributes list to avoid splitting 
    // twice on the same attribute

    // IF result[0] IS CONTAINED IN THE LIST OF ALL CATEGORICAL ATTRIBUTES
    /* 
    // I suspect we don't actually need this, since categorical attributes use multiway splits, which means
    // that after the data is split once on a given cat. attribute, splitting again on the same attribute 
    // will give 0 information gain.
    if (attributes.filter(attr => attr.type === "categorical").map(attr => attr.name).includes(result[0])) {
      remainingAttributes = attributes.filter(attr => attr.name !== result[0])
    }
    */
    
    // get result of the split (Array containing the subset of samples for each child node)
    optimalSplit = splitResults[result[0]];

    // build children nodes from bestSplit 
    /* - binary split (continuous attribute): left (children[0]) gets result of "attr <= threshold", 
     *                                        right (children[1]) gets "attr > threshold"
     * - multiway split (categorical attr.): each child gets the examples that have "attr === value"
     */
    const children = [];

    // recursive calls to grow subtrees rooted in children (one call per child, using 
    // subset from optimal split as new set of examples)
    for (const examplesSubset of optimalSplit) {
      nodeId++;
      const recCallResult = CART(examplesSubset, attributes, targetAttribute, targetAttributeValues, nodeId);
      nodeId = recCallResult[0];
      children.push(recCallResult[1]);
    }

    root.children = children;
  }

  return [nodeId, root];
}