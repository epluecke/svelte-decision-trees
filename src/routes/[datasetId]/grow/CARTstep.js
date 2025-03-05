/* Decision Tree Algorithm - Final Version
 * CART - Original Tennis Example by Quinlan (1993)
 *
 * This implementation only carries out one step of 
 * the CART algorithm, i.e. a single node is split.
 */

/* Class definitions for Tree and Node
 */
// A class for the nodes within the Tree
class Node {
  // Each node has properties ....... and an ordered list of Node objects that are the children, ordered from leftmost to rightmost child
  constructor(id, feature, featureType, threshold, impurity, samples, numSamples, classDistribution, classLabel){
    this.id = id;
    this.feature = feature;
    this.featureType = featureType;
    this.threshold = threshold;
    this.impurity = impurity;
    this.samples = samples;
    this.numSamples = numSamples;
    this.classDistribution = classDistribution;
    this.classLabel = classLabel;
    this.children = null;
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

// Analogous to getMin, a function that gets key and value for the maximum of an object that contains numerical values
function getMax(obj) {
  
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
const getAttributeValues = (examples, attribute) => (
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

// Function that computes the computes the share of all samples that belong to a certain class; returns an Array
function computeTargetSharesArray(examples, target = "target", targetValues) {
  /* For each target label (class), compute the share of examples belonging to this class. */
  let targetCounts = computeValueCounts(examples, target, targetValues);
  
  let targetShares = [];
  let numObjects = examples.length;
  for (let target in targetCounts) {
      targetShares.push(targetCounts[target] / numObjects);
  }
  
  return targetShares;
}

/* Helper functions for calculating Gini Index, Entropy, etc. */

// helper function to compute entropy of a set of examples w.r.t. the given target
function entropy(examples, target = "target", targetValues) {
  
  let tsa = computeTargetSharesArray(examples, target, targetValues);
  
  let entropy = tsa.reduce((acc, d) => acc - (d * Math.log2(d)), 0);
  
  return entropy;
}

// helper function to compute information gain of an attribute on a set of examples w.r.t. target
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
function informationGain(examples, attribute, target = "target", targetValues) {
  
  let gain = entropy(examples, target, targetValues);
  const attributeValues = getAttributeValues(examples, attribute);
  const splitSubsets = {}; // subsets resulting from splitting examples set on given attribute
  let currSubset = [];
  
  for (const val of attributeValues) {
    // subset of examples that have specific attribute value val
    currSubset = examples.filter((d) => d[attribute] === val); 
    gain -= (currSubset.length / examples.length) * entropy(currSubset, target);
    // add currSubset to map of all subsets (splitSubsets)
    if (splitSubsets[val] == undefined) {
      splitSubsets[val] = currSubset;
    }
  }
  const result = {"gain": gain, "split": splitSubsets};
  return result;
}

// helper function to compute the Gini impurity of a set of examples w.r.t. the given target
function gini(examples, target = "target", targetValues) {
  
  let tsa = computeTargetSharesArray(examples, target, targetValues);
  
  let gini = tsa.reduce((acc, d) => acc - (d * d), 1);

  return gini;
}

// helper function to compute weighted Gini coefficient of an attribute on a set of examples w.r.t. target
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
function weightedGini(examples, attribute, target = "target", targetValues) {
  
  let impurity = 0;
  const attributeValues = getAttributeValues(examples, attribute);
  const splitResult = []; // subsets resulting from splitting examples set on given attribute
  let currSubset = [];
  
  // we're doing an n-ary split here, thus, simply computing the weighted Gini coefficient
  // (no need for determining the optimal split point)
  for (const val of attributeValues) {
    // subset of examples that have specific attribute value val
    currSubset = examples.filter((d) => d[attribute] === val); 
    impurity += (currSubset.length / examples.length) 
                    * gini(currSubset, target, targetValues);
    // add currSubset to "map" of all subsets (splitResult)
    splitResult.push(currSubset);
  }

  const result = {weightedGini: impurity, splitResult: splitResult};

  return result;
}

/* helper function that determines the best split point for a _given_ continuous-valued attribute
 * on a set of examples w.r.t. categorical target (classification tree)
 *
 * new version that does _not_ save impurity and split result for all possible split points but
 * only keeps the current minimum impurity (and the corresponding split point + split result)
 */
function determineOptimalSplit(examples, attribute, target = "target", targetValues) {
  
  console.log("examples: ");
  console.log(examples);

  // get all values of the (numerical) attribute present in the set of examples, sort them (ascending)
  const attributeValues = getAttributeValues(examples,attribute).sort();
  console.log("Values of current attribute '" + attribute + "':");
  console.log(attributeValues);
  // object bestSplit that saves properties of the best split among the ones considered so far
  let bestSplit = {threshold: null, weightedGini: Infinity, splitResult: null};
  let leftSubset = [], rightSubset = [];

  // do binary splits only, check every val in attributeValues as potential split point
  // (actually, instead, check midpoint between val and next entry in attributeValues)
  // define subsets as leftChild = { d | d[attribute] <= val } and rightChild = { d | d[attribute] > val }

  for (let i = 0; i < attributeValues.length - 1; i++) {

    console.log("determineOptimalSplit, Iteration " + i);

    console.log("Determining split point ... computing mean of entries " + i + " and " + Number(i+1) + " in 'attributeValues': ");
    console.log("( " + attributeValues[i] + " + " + attributeValues[i+1] + ") / 2");
    
    const splitPoint = (attributeValues[i] + attributeValues[i+1]) / 2;

    console.log("Split point: " + splitPoint);
    
    // subsets of examples for left and right child, respectively, defined as above
    leftSubset = examples.filter((d) => d[attribute] <= splitPoint); 
    rightSubset = examples.filter((d) => d[attribute] > splitPoint);
    console.log("Left and right subset, respectively:");
    console.log(leftSubset);
    console.log(rightSubset);
    
    // compute weighted Gini impurity of split at current splitPoint 
    const weightedGini = (leftSubset.length / examples.length) 
                              * gini(leftSubset, target, targetValues) 
                       + (rightSubset.length / examples.length) 
                              * gini(rightSubset, target, targetValues);

    console.log("Weighted Gini coefficient: " + weightedGini);
    
    // check if impurity is lower than the previous minimum: if yes, update bestSplit accordingly 
    if (weightedGini < bestSplit.weightedGini) {
      console.log("Weighted Gini updated! Found lower impurity.")
      bestSplit.threshold = splitPoint;
      bestSplit.weightedGini = weightedGini;
      bestSplit.splitResult = [leftSubset, rightSubset];
      console.log("New split point: ");
      console.log(splitPoint);
      console.log("New (weighted Gini) impurity: ");   
      console.log(weightedGini);
      console.log("New split result (left + right subset): ");
      console.log(bestSplit.splitResult);
    }
  }

  return bestSplit;
}

/* Create/initialise the full tree's root node ("global root") -- before performing the first CART splitting step.
 */
export function createRoot(examples, target, targetValues) {

  // compute the class distribution for the set of examples (how many examples per target)
  let classDistribution = computeValueCounts(examples, target, targetValues); 
  
  // Create root node and set properties that are already known.
  // Node id 0 is reserved for the global root.
  const root = new Node();
  root.id = 0; 
  root.feature = null;
  root.featureType = null;
  root.threshold = null;
  root.impurity = gini(examples, target, targetValues);;
  root.samples = examples;
  root.numSamples = examples.length;
  root.classDistribution = classDistribution;
  root.classLabel = getMax(classDistribution)[0];

  return root;
}

/* CART algorithm: implementation following "The Elements of Statistical Learning"
 * -- handles both numerical (continuous) and categorical attributes
 * -- this version is non-recursive for interaction purposes, each call does a single splitting step
 */
/* Parameters:
 * - examples: the training examples (that are associated with the node that we want to split), given as 
 *             an array of objects, each of which represents a line in the dataset CSV, 
 * - target: the attribute whose value is to be predicted by the tree (a string)
 * - attributes: array of all attributes (aka features) of the dataset, candidates for best split attribute.
 * Returns:
 * - the next free nodeId (highest id among the children plus one)
 * - a reference to the (sub)tree rooted in the node that was just split
 * Notes:
 * - initial call on global root with nodeId = 0.
 */
  
export function CART(examples, attributes, target, targetValues, nodeId) { 
  
  // Compute the class distribution for the set of examples (how many examples per target).
  let classDistribution = computeValueCounts(examples, target, targetValues);
  // Compute Gini impurity for the current node.
  let impurity = gini(examples, target, targetValues);

  // Create root node (of the current subtree) and set all properties that are already known.
  let root = new Node(nodeId);    
  root.impurity = impurity;
  root.samples = examples;
  root.numSamples = examples.length;
  root.classDistribution = classDistribution;
  root.classLabel = getMax(classDistribution)[0];

  // Increment nodeId, so that it is equal to the next free id.
  nodeId++;


  if (nodeId === 0 || impurity === 0) { //|| attributes.length === 0 ) { //|| examples.length < 3) { 
    // nodeId === 0
    //  => current node (root of current subtree) is the global root => initialise remaining properties,
    // impurity === 0
    //  => current node can/should not be split further.
    root.feature = null;
    root.featureType = null;
    root.threshold = null;
    root.children = null;
  }
  else {
    // Case: nodeId !== 0 && impurity !== 0
    // Node id 0 is reserved for the (global) root, thus if (nodeId !== 0), the current root 
    // is not the full tree's root => perform a CART splitting step.
    
    let optimalSplit;  
    let result;
    // let remainingAttributes = attributes;

    
    if (impurity === 0) {     
      root.feature = null;
      root.featureType = null;
      root.threshold = null;
      root.children = null;
      // remaining properties have been set at initialisation stage
    }
    else {
      // otherwise compute best split (attribute and split point) and create children:
      const thresholds = {};
      const weightedGinis = {};
      const splitResults = {};

      /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
      // iterate through candidates for best split _attribute_ and compute respective optimal split point
      // (the one that yields the lowest weighted Gini impurity for the resulting children)
      // handle categorical and numerical attributes differently
      for (const attr of attributes) {

        console.log("CART here ... determining best split attribute ... current candidate:")
        console.log(attr.name);
        console.log("Type: ");
        console.log(attr.type);

        let split;
        if (attr.type === "categorical") {
          // n-ary splits, where n is the number of values the current categorical attribute can take
          split = weightedGini(examples, attr.name, target, targetValues);
          thresholds[attr.name] = getAttributeValues(examples, attr.name);
          console.log(attr.type + " attribute --> using 'weightedGini' method.");
        }
        else if (attr.type === "numerical") {
          // binary splits only
          split = determineOptimalSplit(examples, attr.name, target, targetValues);
          thresholds[attr.name] = split.threshold;
          console.log(attr.type + " attribute --> using 'determineOptimalSplit' method.");
        }
        else {
          // throw error
        }
        console.log("Resulting threshold: ");
        console.log(thresholds[attr.name]);
        
        console.log("Best split determined for current attribute: ");
        console.log(split);
        weightedGinis[attr.name] = split.weightedGini;
        splitResults[attr.name] = split.splitResult;
      }
      // search for min value in impurities and return the corresponding attribute (argMin = result[0])
      // and weighted Gini impurity (min = result[1]) of the split 
      result = getMin(weightedGinis);  
      
      // set remaining "primitive" properties of root node (only those that depend on the chosen split are left,
      // i.e. feature, featureType, threshold, children -- children array is set later)
      root.feature = result[0];
      console.log("weightedGinis: ");
      console.log(weightedGinis);
      console.log("thresholds: ");
      console.log(thresholds);
      console.log("Result: ");
      console.log(result);
      console.log("Attributes");
      console.log(attributes);
      root.featureType = attributes.find(a => a.name === result[0]).type
      root.threshold = thresholds[result[0]];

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
      
      // get result of the split (array containing the subset of samples for each child node)
      optimalSplit = splitResults[result[0]];

      // build children nodes from bestSplit 
      /* - binary split (continuous attribute): left (children[0]) gets result of "attr <= threshold", 
      *                                        right (children[1]) gets "attr > threshold"
      * - multiway split (categorical attr.): each child gets the examples that have "attr === value"
      */
      const children = [];

      // set some properties for the child node objects: 
      // id; feature; featureType; threshold; impurity; samples;
      // numSamples; classDistribution; classLabel; children;

      // each subset from optimal split gets its associated child node
      for (const examplesSubset of optimalSplit) {
        classDistribution = computeValueCounts(examplesSubset, target, targetValues);
        children.push(
          new Node(
            // id
            nodeId, 
            // feature
            undefined,
            // featureType
            undefined,
            // threshold
            undefined,
            // impurity 
            gini(examplesSubset, target, targetValues), 
            // samples
            examplesSubset,
            // numSamples
            examplesSubset.length, 
            // classDistribution
            classDistribution,
            // classLabel
            getMax(classDistribution)[0],
            // children
            undefined
          )
        );
        nodeId++;
      }
      root.children = children;
    }
  }

  return [ nodeId, root ];
}

// recursive calls to grow subtrees rooted in children (one call per child, using 
// subset from optimal split as new set of examples)
/* 
for (const examplesSubset of optimalSplit) {
  nodeId++;
  const recCallResult = CART(examplesSubset, attributes, target, targetValues, nodeId);
  nodeId = recCallResult[0];
  children.push(recCallResult[1]);
} 
*/