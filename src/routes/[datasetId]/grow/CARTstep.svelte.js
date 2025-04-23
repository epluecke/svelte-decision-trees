import { error } from '@sveltejs/kit';
import { getMin, getMax, getAttributeValues, computeValueCounts } from '$lib/CART/helpers';
import { gini, weightedGiniCategorical, weightedGiniBinaryCategorical, weightedGiniNumerical, determineOptimalSplit, determineOptimalSplitBinaryCat } from "$lib/CART/splitting";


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

  isPreview = $state(false);

  // Each node has properties ....... and an ordered list of Node objects that are the children, ordered from leftmost to rightmost child
  constructor(id, splitPredicate, impurity, samples, numSamples, classDistribution, classLabel, feature, featureType, threshold, isPreview){
    this.id = id;
    this.splitPredicate = splitPredicate;
    this.impurity = impurity;
    this.samples = samples;
    this.numSamples = numSamples;
    this.classDistribution = classDistribution;
    this.classLabel = classLabel;
    this.feature = feature;
    this.featureType = featureType;
    this.threshold = threshold;
    this.isPreview = isPreview;
    this.children = null;
  }
}

// Decision tree class (multiple children, not necessarily binary).
// Class fields: root, which is a reference to the root node of the decision tree, 
// nextFreeId, which keeps track of the next possible id to be given to a new (child) 
// node in a CART split, and features, target, and targetValues, which pertain to 
// the classification problem modelled by the decision tree.
// (An object of this class is used as input to the d3TreeLayout algorithm/method.)

export class DecisionTree {

  // root = $state(null);
  root = null;
  // nextFreeId = $state(0);
  nextFreeId = 0;

  // Constructor: takes a Node object and makes it the root of the new DecisionTree object
  constructor(samples, features, target, targetValues){

    // compute the class distribution for the set of samples (how many samples per target)
    const classDistribution = computeValueCounts(samples, target, targetValues); 

    // Create root node and set properties that are already known.
    const root = new Node();
    root.id = 0; 
    root.splitPredicate = null; // splitPredicate contains the decision made in the parent node, which is null for the root.
    root.impurity = gini(samples, target, targetValues);;
    root.samples = samples;
    root.numSamples = samples.length;
    root.classDistribution = classDistribution;
    root.classLabel = getMax(classDistribution)[0];
    root.feature = null;
    root.featureType = null;
    root.threshold = null;
    // Global root is the only node that is always "final", i.e. never just preliminary/preview
    root.isPreview = false;
    root.children = null;

    // Set root of the decision tree + all other properties.
    this.root = root;
    this.nextFreeId = 1;
    this.features = features;
    this.target = target;
    this.targetValues = targetValues;
  }
 
  // Get node by id
  findNode(id){

    console.log(`HELLO FROM findNode(${id}) - Searching node...`);

    let checkNext = []; // Array of nodes to be checked next; functions as a Queue.
    let node = this.root; // Start search in root node

    while (node.id !== id) {

      // console.log("... node has not been found yet.");

      if (node.children) {
        // console.log("...children of current node: ");
        // console.log(node.children);

        // Append children of the current node to checkNext
        checkNext = checkNext.concat(node.children);
      } 
      // else {
      //   console.log("node.children is null");
      // }

      // console.log("... queue of nodes to be checked next: ");
      // for (const c of checkNext) {
      //   console.log(c);        
      // }

      if (checkNext.length) { // checkNext is not empty
        // Remove first element of checkNext and save it in variable node; continue while-loop
        node = checkNext.shift();

        // console.log("...checking this node: ");
        // console.log(node);
      }
      else {
        return null;
      }        
    }
    return node;
  }


  /* 
    Function that does the first half of the CART algorithm: 
    it evaluates all features (and, at least for numerical ones, 
    all possible split points a.k.a. thresholds) w.r.t. 
    the resulting weighted Gini impurity. 
  */
  CARTEvaluateFeatures(splitNodeId) { 
    
    const currentNode = this.findNode(splitNodeId);
    const features = this.features;
    const target = this.target;
    const targetValues = this.targetValues;

    let samples;

    if (currentNode) {
      samples = currentNode.samples;
    } else {
      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});
    }

    let optimalSplit;  
    let result;
    // let remainingFeatures = features;
    
    // Compute best split (attribute and split point) and create children:
    const thresholds = {};
    const weightedGinis = {};
    const splitResults = {};

    /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
    // Iterate through candidates for best split attribute and compute respective optimal split point
    // (the one that minimizes the weighted Gini impurity of the resulting children).
    // Categorical and numerical features are handled differently.
    for (const feature of features) {
      
      console.log("CARTEvaluateFeatures ... determining best split attribute ... current candidate:")
      console.log(feature.name);
      console.log("Type: ");
      console.log(feature.type);
     
      let split;

      if (getAttributeValues(samples, feature.name).length > 1) { 
        // If this condition is false, the node cannot be split on this attribute since all samples have the same value for this attribute
        
        if (feature.type === "categorical") {
          // n-ary splits, where n is the number of values the current categorical attribute can take
          split = weightedGiniCategorical(samples, feature.name, target, targetValues);
          thresholds[feature.name] = getAttributeValues(samples, feature.name);
          /* console.log(feature.type + " attribute --> using 'weightedGiniCategorical' method."); */
        }
        else if (feature.type === "numerical") {
          // binary splits only
          console.log(`Calling determineOptimalSplit(samples, ${feature.name}, ${target}, targetValues):`);
          split = determineOptimalSplit(samples, feature.name, target, targetValues);
          thresholds[feature.name] = split.threshold;
          /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
        } 
        else {
          error({message: 'Attribute type must be "categorical" or "numerical".'});
        }
        
        console.log("Resulting threshold: ");
        console.log(thresholds[feature.name]);
        
        console.log("Best split determined for current attribute: ");
        console.log(split); 
      
        weightedGinis[feature.name] = split.weightedGini;
        splitResults[feature.name] = split.splitResult;
      }
      else {
        console.log(`Cannot split on "${feature.name}" since it has the same value for all samples in this node.`)
      }
    }
    // search for min value in impurities and return the corresponding attribute (argMin = result[0])
    // and weighted Gini impurity (min = result[1]) of the split 
    result = getMin(weightedGinis);  

    const suggestedSplit = {
      featureName: result[0],
      threshold: thresholds[result[0]],
      subsets: splitResults[result[0]] // array containing the subset of samples for each (potential) child node
    };

    return {
      weightedGinis,
      thresholds,
      splitResults,
      suggestedSplit
    };
  }

  /* 
    Function that does the first half of the CART algorithm, Alternative Version: 
    evaluates all features and all possible split points a.k.a. thresholds
    for BOTH the numerical AND the categorical attributes ("special" binary splits
    on categorical attributes) w.r.t. the resulting weighted Gini impurity. 
  */
  CARTEvaluateFeaturesBinaryCat(splitNodeId) { 
  
    const currentNode = this.findNode(splitNodeId);
    const features = this.features;
    const target = this.target;
    const targetValues = this.targetValues;

    let samples;

    if (currentNode) {
      samples = currentNode.samples;
    } else {
      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});
    }

    let optimalSplit;  
    let result;
    // let remainingFeatures = features;
    
    // Compute best split (attribute and split point) and create children:
    const thresholds = {};
    const weightedGinis = {};
    const splitResults = {};

    /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
    // Iterate through candidates for best split attribute and compute respective optimal split point
    // (the one that minimizes the weighted Gini impurity of the resulting children).
    // Categorical and numerical features are handled differently.
    for (const feature of features) {
      
      console.log("CARTEvaluateFeaturesBinaryCat ... determining best split attribute ... current candidate:")
      console.log(feature.name);
      console.log("Type: ");
      console.log(feature.type);
      
      let split;

      if (getAttributeValues(samples, feature.name).length > 1) { 
        // If this condition is false, the node cannot be split on this attribute since all samples have the same value for this attribute
        
        if (feature.type === "categorical") {
          // "special" binary splits, splitting off one attribute value at a time
          console.log(`Calling determineOptimalSplit(samples, ${feature.name}, ${target}, targetValues):`);
          split = determineOptimalSplitBinaryCat(samples, feature.name, target, targetValues);
          thresholds[feature.name] = split.threshold;
          console.log(feature.type + " attribute --> using 'determineOptimalSplitBinaryCat' method.");
        }
        else if (feature.type === "numerical") {
          // binary splits only
          console.log(`Calling determineOptimalSplit(samples, ${feature.name}, ${target}, targetValues):`);
          split = determineOptimalSplit(samples, feature.name, target, targetValues);
          thresholds[feature.name] = split.threshold;
          /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
        } 
        else {
          error({message: 'Attribute type must be "categorical" or "numerical".'});
        }
        
        console.log("Resulting threshold: ");
        console.log(thresholds[feature.name]);
        
        console.log("Best split determined for current attribute: ");
        console.log(split); 
      
        weightedGinis[feature.name] = split.weightedGini;
        splitResults[feature.name] = split.splitResult;
      }
      else {
        console.log(`Cannot split on "${feature.name}" since it has the same value for all samples in this node.`)
      }
    }
    // search for min value in impurities and return the corresponding attribute (argMin = result[0])
    // and weighted Gini impurity (min = result[1]) of the split 
    result = getMin(weightedGinis);  

    const suggestedSplit = {
      featureName: result[0],
      threshold: thresholds[result[0]],
      subsets: splitResults[result[0]] // array containing the subset of samples for each (potential) child node
    };

    return {
      weightedGinis,
      thresholds,
      splitResults,
      suggestedSplit
    };
  }

  /* 
    Function that does the second half of the CART algorithm: 
    given the id of the split node and the desired splitting 
    feature (= object with string properties "name" and "type") 
    as well as the desired threshold (a.k.a. split point) as 
    parameters, it performs the actual split by creating child
    nodes, assigning the appropriate values to their properties, 
    and pushing them to the children array of the split node.
  */
  CARTSplitNode(splitNodeId, feature, threshold) {

    console.log(`Calling CARTSplitNode(${splitNodeId}, ${feature}, ${threshold})`);

    // Find node with id splitNodeId in the tree.
    const currentNode = this.findNode(splitNodeId);
    const target = this.target;
    const targetValues = this.targetValues;

    let samples;

    if (!currentNode) {

      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});

    } else {

      samples = currentNode.samples;

      // set remaining "primitive" properties of currentNode (only those that depend on the chosen split are left,
      // i.e. feature, featureType, threshold, children -- children array is set later)
      currentNode.feature = feature;
      // currentNode.featureType = feature.type;
      currentNode.featureType = this.features.find(f => f.name === feature).type;
      currentNode.threshold = threshold;
    
      // Determine result of the split (array containing the subset of samples for each child node)
      let splitResult;

      if (currentNode.featureType === "categorical") {
        // n-ary splits, where n is the number of values the current categorical attribute can take
        splitResult = weightedGiniCategorical(samples, feature, target, targetValues).splitResult;
        /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
      }
      else if (currentNode.featureType === "numerical") {
        // binary splits only
        splitResult = weightedGiniNumerical(samples, feature, threshold, target, targetValues).splitResult;
        /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
      }
      else {
        error({message: 'Attribute type must be "categorical" or "numerical".'});
      }

      // build children nodes from splitResult 
      /* - binary split (continuous attribute): left (children[0]) gets result of "feature <= threshold", 
      *                                        right (children[1]) gets "feature > threshold"
      * - multiway split (categorical feature): each child gets the samples that have "feature === value"
      */
      const children = [];
      let classDistribution;

      const splitPredicate = (i) => {
        if (currentNode.featureType === "numerical") {
          if (i===0) { // left child of binary split
            return `${currentNode.feature} ≤ ${currentNode.threshold}`; 
          } else { // right child of binary split
            return `${currentNode.feature} > ${currentNode.threshold}`;
          }  
        } else if (currentNode.featureType === "categorical") {
          return `${currentNode.feature} = ${currentNode.threshold[i]}`;
        } else { // currentNode.featureType is not defined correctly
          return -1;
        }
      };

      // set some properties for the child node objects: 
      // id; feature; featureType; threshold; impurity; samples; numSamples; classDistribution; classLabel; children;

      // each subset produced by the optimal split gets its associated child node
      //for (const examplesSubset of splitResult) {
      for (let i = 0; i < splitResult.length; i++) {

        const examplesSubset = splitResult[i];
        classDistribution = computeValueCounts(examplesSubset, target, targetValues);

        /* console.log("Creating a new child node with id " + this.nextFreeId); */
        children.push(
          new Node(
            // id
            this.nextFreeId, 
            // splitPredicate
            splitPredicate(i),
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
            // feature
            null,
            // featureType
            null,
            // threshold
            null,
            // isPreview
            true,
            // children
            null
          )
        );
        this.nextFreeId++;
      }
      currentNode.children = children;
    }
  }

  /* 
    Alternative version of the above function -- does "special" binary 
    splits on categorical attributes instead of multiway ones 
    ("special": splits off a single attribute value, so that we do
    not have to consider exponentially many different partitions).
    Numerical attribute handling unchanged.
  */
  CARTSplitNodeBinaryCat(splitNodeId, feature, threshold) {

    console.log(`Calling CARTSplitNodeBinaryCat(${splitNodeId}, ${feature}, ${threshold})`);

    // Find node with id splitNodeId in the tree.
    const currentNode = this.findNode(splitNodeId);
    const target = this.target;
    const targetValues = this.targetValues;

    let samples;

    if (!currentNode) {

      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});

    } else {

      samples = currentNode.samples;

      // set remaining "primitive" properties of currentNode (only those that depend on the chosen split are left,
      // i.e. feature, featureType, threshold, children -- children array is set later)
      currentNode.feature = feature;
      // currentNode.featureType = feature.type;
      currentNode.featureType = this.features.find(f => f.name === feature).type;
      currentNode.threshold = threshold;
    
      // Determine result of the split (array containing the subset of samples for each child node)
      let splitResult;

      if (currentNode.featureType === "categorical") {
        // "special" binary splits, splitting off a single attribute value
        splitResult = weightedGiniBinaryCategorical(samples, feature, threshold, target, targetValues).splitResult;
        /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
      }
      else if (currentNode.featureType === "numerical") {
        // binary splits only
        splitResult = weightedGiniNumerical(samples, feature, threshold, target, targetValues).splitResult;
        /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
      }
      else {
        error({message: 'Attribute type must be "categorical" or "numerical".'});
      }

      // build children nodes from splitResult 
      /* - binary split (continuous attribute): left (children[0]) gets result of "feature <= threshold", 
      *                                        right (children[1]) gets "feature > threshold"
      * - "special" binary split (categorical feature): 
      *                               left (children[0]) gets result of "feature === threshold", 
      *                               right (children[1]) gets "feature !== threshold"
      */
      const children = [];
      let classDistribution;

      const splitPredicate = (i) => {
        if (currentNode.featureType === "numerical") {
          if (i===0) { // left child of binary split
            return `${currentNode.feature} ≤ ${currentNode.threshold}`; 
          } else { // right child of binary split
            return `${currentNode.feature} > ${currentNode.threshold}`;
          }  
        } else if (currentNode.featureType === "categorical") {
          if (i===0) { // left child of binary split
            return `${currentNode.feature} = ${currentNode.threshold}`;
          } else { // right child of binary split
            // const featureValuesWOThreshold = 
                  // getAttributeValues(samples, currentNode.feature).filter((d) => d !== currentNode.threshold);
            // return `${currentNode.feature} ∊ {${featureValuesWOThreshold}}`;

            // use the following "notation" since it is more versatile (does not depend on the number of 
            // remaining attribute values in the right child)
            return `${currentNode.feature} ≠ ${currentNode.threshold}`;
          } 
        } else { // currentNode.featureType is not defined correctly
          return -1;
        }
      };

      // set some properties for the child node objects: 
      // id; feature; featureType; threshold; impurity; samples; numSamples; classDistribution; classLabel; children;

      // each subset produced by the optimal split gets its associated child node
      //for (const examplesSubset of splitResult) {
      for (let i = 0; i < splitResult.length; i++) {

        const examplesSubset = splitResult[i];
        classDistribution = computeValueCounts(examplesSubset, target, targetValues);

        /* console.log("Creating a new child node with id " + this.nextFreeId); */
        children.push(
          new Node(
            // id
            this.nextFreeId, 
            // splitPredicate
            splitPredicate(i),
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
            // feature
            null,
            // featureType
            null,
            // threshold
            null,
            // isPreview
            true,
            // children
            null
          )
        );
        this.nextFreeId++;
      }
      currentNode.children = children;
    }
  }


  /* CART METHOD -- both parts -- OLD & BROKEN! */
  /* CART algorithm (as instance method): implementation following "The Elements of Statistical Learning"
  * -- handles both numerical (continuous) and categorical features
  * -- this version is non-recursive for interaction purposes, each call does a single splitting step
  */
  /* Parameter: - splitNodeId: id of the node to be split.
   * Instance method => called on a DecisionTree object, "this" has the following properties:
   * - decisionTree: an object with the properties
   *   - root: the root node of the decision tree (not needed in CART)
   *   - nextFreeId: the id that can be assigned to the first child added during the CART splitting step
   *   - features: array of all features of the underlying classification problem, split feature candidates
   *   - target: the attribute whose value is to be predicted by the tree (a string)
   *   - targetValues: all possible values of the target (i.e. the classes)
   * Notes:
   * - initial call on global root with splitNodeId = 0.
   */   
  CART(splitNodeId) { 
    
    const currentNode = this.findNode(splitNodeId);
    const features = this.features;
    const target = this.target;
    const targetValues = this.targetValues;

    let samples;

    if (currentNode) {
      samples = currentNode.samples;
    } else {
      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});
    }

    let optimalSplit;  
    let result;
    // let remainingFeatures = features;
    
    // Compute best split (attribute and split point) and create children:
    const thresholds = {};
    const weightedGinis = {};
    const splitResults = {};

    /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
    // Iterate through candidates for best split attribute and compute respective optimal split point
    // (the one that minimizes the weighted Gini impurity of the resulting children).
    // Categorical and numerical features are handled differently.
    for (const feature of features) {
      /* 
      console.log("CART here ... determining best split attribute ... current candidate:")
      console.log(feature.name);
      console.log("Type: ");
      console.log(feature.type);
      */
      let split;
      if (feature.type === "categorical") {
        // n-ary splits, where n is the number of values the current categorical attribute can take
        split = weightedGini(samples, feature.name, target, targetValues);
        thresholds[feature.name] = getAttributeValues(samples, feature.name);
        /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
      }
      else if (feature.type === "numerical") {
        // binary splits only
        split = determineOptimalSplit(samples, feature.name, target, targetValues);
        thresholds[feature.name] = split.threshold;
        /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
      }
      else {
        error({message: 'Attribute type must be "categorical" or "numerical".'});
      }
      /* 
      console.log("Resulting threshold: ");
      console.log(thresholds[feature.name]);
      
      console.log("Best split determined for current attribute: ");
      console.log(split); 
      */
      weightedGinis[feature.name] = split.weightedGini;
      splitResults[feature.name] = split.splitResult;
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
    console.log(features);
    */
    currentNode.featureType = features.find(a => a.name === result[0]).type
    currentNode.threshold = thresholds[result[0]];
    
    // get result of the split (array containing the subset of samples for each child node)
    optimalSplit = splitResults[result[0]];

    // build children nodes from bestSplit 
    /* - binary split (continuous attribute): left (children[0]) gets result of "feature <= threshold", 
    *                                        right (children[1]) gets "feature > threshold"
    * - multiway split (categorical feature): each child gets the samples that have "feature === value"
    */
    const children = [];
    let classDistribution;

    // set some properties for the child node objects: 
    // id; feature; featureType; threshold; impurity; samples; numSamples; classDistribution; classLabel; children;

    // each subset produced by the optimal split gets its associated child node
    for (const examplesSubset of optimalSplit) {
      classDistribution = computeValueCounts(examplesSubset, target, targetValues);

      /* console.log("Creating a new child node with id " + this.nextFreeId); */
      children.push(
        new Node(
          // id
          this.nextFreeId, 
          // feature
          null,
          // featureType
          null,
          // threshold
          null,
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
          null
        )
      );
      this.nextFreeId++;
    }
    currentNode.children = children;
  }

}