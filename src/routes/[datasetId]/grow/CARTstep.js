import { error } from '@sveltejs/kit';
import { getMin, getMax, getAttributeValues, computeValueCounts } from '$lib/CART/helpers';
import { gini, weightedGini, determineOptimalSplit } from "$lib/CART/splitting";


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

// Decision tree class (multiple children, not necessarily binary).
// Class fields: root, which is a reference to the root node of the decision tree, 
// nextFreeId, which keeps track of the next possible id to be given to a new (child) 
// node in a CART split, and features, target, and targetValues, which pertain to 
// the classification problem modelled by the decision tree.
// (An object of this class is used as input to the d3TreeLayout algorithm/method.)

class DecisionTree {

  // Constructor: takes a Node object and makes it the root of the new DecisionTree object
  constructor(root, nextFreeId, features, target, targetValues){
    this.root = root;
    this.nextFreeId = nextFreeId;
    this.features = features;
    this.target = target;
    this.targetValues = targetValues;
  }

  // Get node by id
  getNode(id){

    const checkNext = []; // Array of nodes to be checked next; functions as a Queue.
    let node = this.root; // Start search in root node

    while (node.id !== id) {
      // Append children of the current node to checkNext
      checkNext.concat(node.children);
      if (checkNext.length) { // checkNext is not empty
        // Remove first element of checkNext and save it in variable node; continue while-loop
        node = checkNext.shift();
      }
      else {
        return null;
      }        
    }
    return node;
  }

}



/* Creates a hierarchy and initialises it with the "global" root node -- before performing the first CART splitting step.
 */
export function createHierarchy(examples, target, targetValues) {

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

  return new Hierarchy(root, 1);
}

/* CART algorithm: implementation following "The Elements of Statistical Learning"
 * -- handles both numerical (continuous) and categorical attributes
 * -- this version is non-recursive for interaction purposes, each call does a single splitting step
 */
/* Parameters:
 * - currentNodeId: id of the node to be split,
 * - hierarchy: the hierarchy which the current node is a part of and which is modified by the split, adding
 *              children to the current node,
 * - attributes: array of all attributes (aka features) of the dataset, candidates for best split attribute,
 * - target: the attribute whose value is to be predicted by the tree (a string),
 * - targetValues: all possible values of the target attribute/feature,
 * Returns:
 * - a reference to the updated hierarchy (including updated property nextFreeId)
 * Notes:
 * - initial call on global root with currentNodeId = 0.
 */
  
export function CART(currentNodeId, hierarchy, attributes, target, targetValues) { 
  
  const currentNode = hierarchy.getNode(currentNodeId);
  let examples;

  if (currentNode) {
    examples = currentNode.samples;
  } else {
    error({message: 'Invalid id: hierarchy does not contain a node with currentNodeId.'});
  }

  // Compute the class distribution for the set of examples (how many examples per target).
  let classDistribution = computeValueCounts(examples, target, targetValues);
  // Compute Gini impurity for the current node.
  let impurity = gini(examples, target, targetValues);

  let optimalSplit;  
  let result;
  // let remainingAttributes = attributes;
  
  // Compute best split (attribute and split point) and create children:
  const thresholds = {};
  const weightedGinis = {};
  const splitResults = {};

  /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
  // Iterate through candidates for best split attribute and compute respective optimal split point
  // (the one that minimizes the weighted Gini impurity of the resulting children).
  // Categorical and numerical attributes are handled differently.
  for (const attr of attributes) {
    /* 
    console.log("CART here ... determining best split attribute ... current candidate:")
    console.log(attr.name);
    console.log("Type: ");
    console.log(attr.type);
    */
    let split;
    if (attr.type === "categorical") {
      // n-ary splits, where n is the number of values the current categorical attribute can take
      split = weightedGini(examples, attr.name, target, targetValues);
      thresholds[attr.name] = getAttributeValues(examples, attr.name);
      /* console.log(attr.type + " attribute --> using 'weightedGini' method."); */
    }
    else if (attr.type === "numerical") {
      // binary splits only
      split = determineOptimalSplit(examples, attr.name, target, targetValues);
      thresholds[attr.name] = split.threshold;
      /* console.log(attr.type + " attribute --> using 'determineOptimalSplit' method."); */
    }
    else {
      error({message: 'Attribute type must be "categorical" or "numerical".'});
    }
    /* 
    console.log("Resulting threshold: ");
    console.log(thresholds[attr.name]);
    
    console.log("Best split determined for current attribute: ");
    console.log(split); 
    */
    weightedGinis[attr.name] = split.weightedGini;
    splitResults[attr.name] = split.splitResult;
  }
  // search for min value in impurities and return the corresponding attribute (argMin = result[0])
  // and weighted Gini impurity (min = result[1]) of the split 
  result = getMin(weightedGinis);  
  
  // set remaining "primitive" properties of currentNode (only those that depend on the chosen split are left,
  // i.e. feature, featureType, threshold, children -- children array is set later)
  currentNode.feature = result[0];
  /* 
  console.log("weightedGinis: ");
  console.log(weightedGinis);
  console.log("thresholds: ");
  console.log(thresholds);
  console.log("Result: ");
  console.log(result);
  console.log("Attributes");
  console.log(attributes);
   */
  currentNode.featureType = attributes.find(a => a.name === result[0]).type
  currentNode.threshold = thresholds[result[0]];
  
  // get result of the split (array containing the subset of samples for each child node)
  optimalSplit = splitResults[result[0]];

  // build children nodes from bestSplit 
  /* - binary split (continuous attribute): left (children[0]) gets result of "attr <= threshold", 
  *                                        right (children[1]) gets "attr > threshold"
  * - multiway split (categorical attr.): each child gets the examples that have "attr === value"
  */
  const children = [];

  // set some properties for the child node objects: 
  // id; feature; featureType; threshold; impurity; samples; numSamples; classDistribution; classLabel; children;

  // each subset produced by the optimal split gets its associated child node
  for (const examplesSubset of optimalSplit) {
    classDistribution = computeValueCounts(examplesSubset, target, targetValues);

    /* console.log("Creating a new child node with id " + hierarchy.nextFreeId); */

    children.push(
      new Node(
        // id
        hierarchy.nextFreeId, 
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
    hierarchy.nextFreeId++;
  }
  currentNode.children = children;

/* } */
  return hierarchy;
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