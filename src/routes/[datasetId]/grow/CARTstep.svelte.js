import { error } from '@sveltejs/kit';
import { getMin, getMax, getAttributeValues, computeValueCounts, roundToMax3DecimalPlaces } from '$lib/CART/helpers';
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
  constructor(id, splitPredicate, impurity, trainSamples, numTrainSamples, trainClassDistribution, testSamples, numTestSamples, testClassDistribution, classLabel, feature, featureType, threshold, isPreview){
    this.id = id;
    this.splitPredicate = splitPredicate;
    this.impurity = impurity;
    // training data
    this.trainSamples = trainSamples;
    this.numTrainSamples = numTrainSamples;
    this.trainClassDistribution = trainClassDistribution;
    // test data (for lower confusion matrix)
    this.testSamples = testSamples;
    this.numTestSamples = numTestSamples;
    this.testClassDistribution = testClassDistribution;
    // class label determined by majority class in trainSamples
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
  constructor(trainSamples, testSamples, features, catFeatureValues, target, targetValues){

    // compute the class distribution for the set of trainSamples (how many trainSamples per target)
    const trainClassDistribution = computeValueCounts(trainSamples, target, targetValues); 
    // compute the class distribution for the set of testSamples (how many testSamples per target)
    const testClassDistribution = computeValueCounts(testSamples, target, targetValues); 

    // Create root node and set properties that are already known.
    const root = new Node();
    root.id = 0; 
    root.splitPredicate = null; // splitPredicate contains the decision made in the parent node, which is null for the root.
    root.impurity = gini(trainSamples, target, targetValues);;
    root.trainSamples = trainSamples;
    root.numTrainSamples = trainSamples.length;
    root.trainClassDistribution = trainClassDistribution;
    root.testSamples = testSamples;
    root.numTestSamples = testSamples.length;
    root.testClassDistribution = testClassDistribution;
    root.classLabel = getMax(trainClassDistribution)[0];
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
    this.catFeatureValues = catFeatureValues;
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

    (Since this function only determines the best split predicate, 
    it only uses the training samples.)
  */
  CARTEvaluateFeatures(splitNodeId, binaryCatSplits=true) { 

    console.log(`Called CARTEvaluateFeatures(${splitNodeId}, ${binaryCatSplits})`);
    
    const currentNode = this.findNode(splitNodeId);
    const features = this.features;
    const catFeatureValues = this.catFeatureValues;
    const target = this.target;
    const targetValues = this.targetValues;

    let trainSamples, testSamples;

    if (currentNode) {
      trainSamples = currentNode.trainSamples;
      testSamples = currentNode.testSamples;
    } else {
      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});
    }

    let optimalSplit, result;
    // let remainingFeatures = features;
    
    // Compute best split (attribute and split point) and create children:
    const thresholds = {};
    const weightedGinis = {};
    const trainSplitResults = {};
    const testSplitResults = {};
    const possibleSplits = {};

    /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
    // Iterate through candidates for best split attribute and compute respective optimal split point
    // (the one that minimizes the weighted Gini impurity of the resulting children).
    // Categorical and numerical features are handled differently.
    for (const feature of features) {
      
      console.log("CARTEvaluateFeatures ... determining best split attribute ... current candidate:")
      console.log(feature.name);
      console.log("Type: ");
      console.log(feature.type);
      // console.log("Attribute values: ");
      // console.log("- on train set: " + getAttributeValues(trainSamples,feature.name) + ` type: ${typeof(getAttributeValues(trainSamples,feature.name)[0])}`);
      // console.log("- according to properties file: " + catFeatureValues[feature.name] + ` type: ${typeof(getAttributeValues(trainSamples,feature.name)[0])}`);
     
      let splits, optimalSplitForFeature;

      if (getAttributeValues(trainSamples, feature.name).length > 1) { 
        // If this condition is false, the node cannot be split on this attribute 
        // since all trainSamples have the same value for this attribute
        
        if (binaryCatSplits && feature.type === "categorical") {
          // "special" binary splits, splitting off one attribute value at a time
          console.log(`Calling determineOptimalSplit(trainSamples, ${feature.name}, ${target}, targetValues):`);

          ({ splits, optimalSplit: optimalSplitForFeature } = determineOptimalSplitBinaryCat(trainSamples, testSamples, feature.name, catFeatureValues[feature.name], target, targetValues));
          thresholds[feature.name] = optimalSplitForFeature.threshold;
          possibleSplits[feature.name] = splits;

          console.log(feature.type + " attribute --> using 'determineOptimalSplitBinaryCat' method.");
        }
        else if (feature.type === "categorical") {
          // n-ary splits, where n is the number of values the current categorical attribute can take
          console.log("- according to properties file: " + catFeatureValues[feature.name] + ` type: ${typeof(getAttributeValues(trainSamples,feature.name)[0])}`);
     
          optimalSplitForFeature = weightedGiniCategorical(trainSamples, testSamples, feature.name, catFeatureValues[feature.name], target, targetValues);
          thresholds[feature.name] = catFeatureValues[feature.name]; // getAttributeValues(trainSamples, feature.name);
          
          possibleSplits[feature.name] = { threshold: thresholds[feature.name], weightedGini: optimalSplitForFeature.weightedGini };
          /* console.log(feature.type + " attribute --> using 'weightedGiniCategorical' method."); */
        }
        else if (feature.type === "numerical") {
          // binary splits only
          console.log(`Calling determineOptimalSplit(trainSamples, testSamples, ${feature.name}, ${target}, targetValues):`);
          ({ splits, optimalSplit: optimalSplitForFeature } = determineOptimalSplit(trainSamples, testSamples, feature.name, target, targetValues));
          thresholds[feature.name] = optimalSplitForFeature.threshold;
          possibleSplits[feature.name] = splits;
          /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
        } 
        else {
          error({message: 'Attribute type must be "categorical" or "numerical".'});
        }
        
        console.log("Resulting threshold: ");
        console.log(thresholds[feature.name]);
        
        console.log("Best split determined for current attribute: ");
        console.log(optimalSplitForFeature); 
      
        weightedGinis[feature.name] = optimalSplitForFeature.weightedGini;
        trainSplitResults[feature.name] = optimalSplitForFeature.trainSplitResult;
        testSplitResults[feature.name] = optimalSplitForFeature.testSplitResult;
      }
      else {
        console.log(`Cannot split on "${feature.name}" since it has the same value for all trainSamples in this node.`)
      }
    }
    // search for min value in impurities and return the corresponding attribute (argMin = result[0])
    // and weighted Gini impurity (min = result[1]) of the split 
    result = getMin(weightedGinis);  

    const suggestedSplit = {
      featureName: result[0],
      threshold: thresholds[result[0]],
      trainSubsets: trainSplitResults[result[0]], // array containing the subset of trainSamples for each (potential) child node
      testSubsets: testSplitResults[result[0]] // array containing the subset of testSamples for each (potential) child node
    };

    return {
      weightedGinis,
      thresholds,
      trainSplitResults,
      testSplitResults,
      suggestedSplit,
      possibleSplits
    };
  }

  /* 
    Function that does the first half of the CART algorithm, Alternative Version: 
    evaluates all features and all possible split points a.k.a. thresholds
    for BOTH the numerical AND the categorical attributes ("special" binary splits
    on categorical attributes) w.r.t. the resulting weighted Gini impurity. 

    (Same as above: only training samples used to determine split predicate here.)
  */
  // CARTEvaluateFeaturesBinaryCat(splitNodeId) { 
  
  //   const currentNode = this.findNode(splitNodeId);
  //   const features = this.features;
  //   const target = this.target;
  //   const targetValues = this.targetValues;
  //   const catFeatureValues = this.catFeatureValues;

  //   let trainSamples, testSamples;

  //   if (currentNode) {
  //     trainSamples = currentNode.trainSamples;
  //     testSamples = currentNode.testSamples;
  //   } else {
  //     error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});
  //   }

  //   let optimalSplit;  
  //   let result;
  //   // let remainingFeatures = features;
    
  //   // Compute best split (attribute and split point) and create children:
  //   const thresholds = {};
  //   const weightedGinis = {};
  //   const trainSplitResults = {};
  //   const testSplitResults = {};

  //   /* DETERMINE BEST SPLIT ATTRIBUTE / SPLIT ATTRIBUTE OPTIONS IN weightedGinis */
  //   // Iterate through candidates for best split attribute and compute respective optimal split point
  //   // (the one that minimizes the weighted Gini impurity of the resulting children).
  //   // Categorical and numerical features are handled differently.
  //   for (const feature of features) {
      
  //     console.log("CARTEvaluateFeaturesBinaryCat ... determining best split attribute ... current candidate:")
  //     console.log(feature.name);
  //     console.log("Type: ");
  //     console.log(feature.type);
      
  //     let split;

  //     if (getAttributeValues(trainSamples, feature.name).length > 1) { 
  //       // If this condition is false, the node cannot be split on this attribute since all trainSamples have the same value for this attribute
        
  //       if (feature.type === "categorical") {
  //         // "special" binary splits, splitting off one attribute value at a time
  //         console.log(`Calling determineOptimalSplit(trainSamples, ${feature.name}, ${target}, targetValues):`);
  //         split = determineOptimalSplitBinaryCat(trainSamples, testSamples, feature.name, catFeatureValues[feature.name], target, targetValues);
  //         thresholds[feature.name] = split.threshold;
  //         console.log(feature.type + " attribute --> using 'determineOptimalSplitBinaryCat' method.");
  //       }
  //       else if (feature.type === "numerical") {
  //         // binary splits only
  //         console.log(`Calling determineOptimalSplit(trainSamples, ${feature.name}, ${target}, targetValues):`);
  //         split = determineOptimalSplit(trainSamples, testSamples, feature.name, target, targetValues);
  //         thresholds[feature.name] = split.threshold;
  //         /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
  //       } 
  //       else {
  //         error({message: 'Attribute type must be "categorical" or "numerical".'});
  //       }
        
  //       console.log("Resulting threshold: ");
  //       console.log(thresholds[feature.name]);
        
  //       console.log("Best split determined for current attribute: ");
  //       console.log(split); 
      
  //       weightedGinis[feature.name] = split.weightedGini;
  //       trainSplitResults[feature.name] = split.trainSplitResult;
  //       testSplitResults[feature.name] = split.testSplitResult;
  //     }
  //     else {
  //       console.log(`Cannot split on "${feature.name}" since it has the same value for all trainSamples in this node.`)
  //     }
  //   }
  //   // search for min value in impurities and return the corresponding attribute (argMin = result[0])
  //   // and weighted Gini impurity (min = result[1]) of the split 
  //   result = getMin(weightedGinis);  

  //   const suggestedSplit = {
  //     featureName: result[0],
  //     threshold: thresholds[result[0]],
  //     trainSubsets: trainSplitResults[result[0]], // array containing the subset of trainSamples for each (potential) child node
  //     testSubsets: testSplitResults[result[0]] // array containing the subset of testSamples for each (potential) child node
  //   };

  //   return {
  //     weightedGinis,
  //     thresholds,
  //     trainSplitResults,
  //     testSplitResults,
  //     suggestedSplit
  //   };
  // }

  /* 
    Function that does the second half of the CART algorithm: 
    given the id of the split node and the desired splitting 
    feature (= object with string properties "name" and "type") 
    as well as the desired threshold (a.k.a. split point) as 
    parameters, it performs the actual split by creating child
    nodes, assigning the appropriate values to their properties, 
    and pushing them to the children array of the split node.

    (Actually splitting the node here —> also split test data.)
  */
  CARTSplitNode(splitNodeId, feature, threshold, binaryCatSplits=true) {

    console.log(`Calling CARTSplitNode(${splitNodeId}, ${feature}, ${threshold})`);

    // Find node with id splitNodeId in the tree.
    const currentNode = this.findNode(splitNodeId);
    const target = this.target;
    const targetValues = this.targetValues;
    const catFeatureValues = this.catFeatureValues;

    let trainSamples, testSamples; //, weightedGini;

    if (!currentNode) {

      error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});

    } else {

      trainSamples = currentNode.trainSamples;
      testSamples = currentNode.testSamples;

      // set remaining "primitive" properties of currentNode (only those that depend on the chosen split are left,
      // i.e. feature, featureType, threshold, children -- children array is set later)
      currentNode.feature = feature;
      // currentNode.featureType = feature.type;
      currentNode.featureType = this.features.find(f => f.name === feature).type;
      currentNode.threshold = threshold;
    
      // Determine result of the split (array containing the subset of trainSamples/testSamples for each child node)
      let split;

      if (binaryCatSplits && currentNode.featureType === "categorical") {
        // "special" binary splits, splitting off a single attribute value
        split = weightedGiniBinaryCategorical(trainSamples, testSamples, feature, threshold, target, targetValues);
        /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
      }
      else if (currentNode.featureType === "categorical") {
        console.log(`Values for categorical feature ${feature}: ${catFeatureValues[feature]}`);

        // n-ary splits, where n is the number of values the current categorical attribute can take
        split = weightedGiniCategorical(trainSamples, testSamples, feature, catFeatureValues[feature], target, targetValues);
        /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
      }
      else if (currentNode.featureType === "numerical") {
        // binary splits only
        split = weightedGiniNumerical(trainSamples, testSamples, feature, threshold, target, targetValues);
        /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
      }
      else {
        error({message: 'Attribute type must be "categorical" or "numerical".'});
      }

      // build children nodes from trainSplitResult 
      /* - binary split (continuous attribute): left (children[0]) gets result of "feature <= threshold", 
      *                                        right (children[1]) gets "feature > threshold"
      * - multiway split (categorical feature): each child gets the trainSamples that have "feature === value"
      */
      const children = [];

      const splitPredicate = (i) => {
        if (currentNode.featureType === "numerical") {
          if (i===0) { // left child of binary split
            return `${currentNode.feature} ≤ ${roundToMax3DecimalPlaces(currentNode.threshold)}`; 
          } else { // right child of binary split
            return `${currentNode.feature} > ${roundToMax3DecimalPlaces(currentNode.threshold)}`;
          }  
        } else if (binaryCatSplits && currentNode.featureType === "categorical") {
          if (i===0) { // left child of binary split
            return `${currentNode.feature} = ${currentNode.threshold}`;
          } else { // right child of binary split
            // use the following "notation" since it is more versatile (does not depend on the number of 
            // remaining attribute values in the right child)
            return `${currentNode.feature} ≠ ${currentNode.threshold}`;
          }         
        } else if (currentNode.featureType === "categorical") {
          return `${currentNode.feature} = ${currentNode.threshold[i]}`;
        } else { // currentNode.featureType is not defined correctly
          return -1;
        }
      };

      // set some properties for the child node objects: 
      // id; feature; featureType; threshold; impurity; trainSamples; numTrainSamples; trainClassDistribution; classLabel; children;

      // each subset produced by the optimal training data split gets its associated child node 
      // (note that some of these subsets may be empty!)

      // weightedGini = split.weightedGini;
      // console.log("weighted gini"+weightedGini);
      let trainSplitResult = split.trainSplitResult;
      let testSplitResult = split.testSplitResult;
      let trainSubsetClassDistribution, testSubsetClassDistribution;

      console.log(`trainSplitResult.length === testSplitResult.length: ${trainSplitResult.length === testSplitResult.length}`);

      for (let i = 0; i < trainSplitResult.length; i++) {

        const trainSubset = trainSplitResult[i];
        trainSubsetClassDistribution = computeValueCounts(trainSubset, target, targetValues);

        const testSubset = testSplitResult[i];
        testSubsetClassDistribution = computeValueCounts(testSubset, target, targetValues);

        /* console.log("Creating a new child node with id " + this.nextFreeId); */
        children.push(
          new Node(
            // id
            this.nextFreeId, 
            // splitPredicate
            splitPredicate(i),
            // impurity - Gini impurity if trainSubset is NOT empty, else 0
            trainSubset.length ? gini(trainSubset, target, targetValues) : 0 , 
            // trainSamples - may be empty
            trainSubset,
            // numTrainSamples - may be 0
            trainSubset.length, 
            // trainClassDistribution
            trainSubsetClassDistribution,
            // testSamples - may be empty
            testSubset,
            // numTestSamples - may be 0
            testSubset.length, 
            // testClassDistribution
            testSubsetClassDistribution,
            // classLabel - majority class label in trainSubset if trainSubset is NOT empty, 
            //              else majority class label in parent
            trainSubset.length ? getMax(trainSubsetClassDistribution)[0] : getMax(currentNode.trainClassDistribution)[0] ,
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
    // return weightedGini;
  }

  /* 
    Alternative version of the above function -- does "special" binary 
    splits on categorical attributes instead of multiway ones 
    ("special": splits off a single attribute value, so that we do
    not have to consider exponentially many different partitions).
    Numerical attribute handling unchanged.
  */
  // CARTSplitNodeBinaryCat(splitNodeId, feature, threshold) {

  //   console.log(`Calling CARTSplitNodeBinaryCat(${splitNodeId}, ${feature}, ${threshold})`);

  //   // Find node with id splitNodeId in the tree.
  //   const currentNode = this.findNode(splitNodeId);
  //   const target = this.target;
  //   const targetValues = this.targetValues;
  //   // const catFeatureValues = this.catFeatureValues;

  //   let trainSamples, testSamples;

  //   if (!currentNode) {

  //     error(404, {message: 'Invalid id: decision tree does not contain a node with id ' + splitNodeId + '.'});

  //   } else {

  //     trainSamples = currentNode.trainSamples;
  //     testSamples = currentNode.testSamples;

  //     // set remaining "primitive" properties of currentNode (only those that depend on the chosen split are left,
  //     // i.e. feature, featureType, threshold, children -- children array is set later)
  //     currentNode.feature = feature;
  //     // currentNode.featureType = feature.type;
  //     currentNode.featureType = this.features.find(f => f.name === feature).type;
  //     currentNode.threshold = threshold;
    
  //     // Determine result of the split (array containing the subset of trainSamples/testSamples for each child node)
  //     let split;

  //     if (currentNode.featureType === "categorical") {
  //       // "special" binary splits, splitting off a single attribute value
  //       split = weightedGiniBinaryCategorical(trainSamples, testSamples, feature, threshold, target, targetValues);
  //       /* console.log(feature.type + " attribute --> using 'weightedGini' method."); */
  //     }
  //     else if (currentNode.featureType === "numerical") {
  //       // binary splits only
  //       split = weightedGiniNumerical(trainSamples, testSamples, feature, threshold, target, targetValues);
  //       /* console.log(feature.type + " attribute --> using 'determineOptimalSplit' method."); */
  //     }
  //     else {
  //       error({message: 'Attribute type must be "categorical" or "numerical".'});
  //     }

  //     // build children nodes from trainSplitResult 
  //     /* - binary split (continuous attribute): left (children[0]) gets result of "feature <= threshold", 
  //     *                                        right (children[1]) gets "feature > threshold"
  //     * - "special" binary split (categorical feature): 
  //     *                               left (children[0]) gets result of "feature === threshold", 
  //     *                               right (children[1]) gets "feature !== threshold"
  //     */
  //     const children = [];

  //     const splitPredicate = (i) => {
  //       if (currentNode.featureType === "numerical") {
  //         if (i===0) { // left child of binary split
  //           return `${currentNode.feature} ≤ ${currentNode.threshold}`; 
  //         } else { // right child of binary split
  //           return `${currentNode.feature} > ${currentNode.threshold}`;
  //         }  
  //       } else if (currentNode.featureType === "categorical") {
  //         if (i===0) { // left child of binary split
  //           return `${currentNode.feature} = ${currentNode.threshold}`;
  //         } else { // right child of binary split
  //           // use the following "notation" since it is more versatile (does not depend on the number of 
  //           // remaining attribute values in the right child)
  //           return `${currentNode.feature} ≠ ${currentNode.threshold}`;
  //         } 
  //       } else { // currentNode.featureType is not defined correctly
  //         return -1;
  //       }
  //     };

  //     // set some properties for the child node objects: 
  //     // id; feature; featureType; threshold; impurity; trainSamples; numTrainSamples; trainClassDistribution; classLabel; children;

  //     // each subset produced by the optimal split gets its associated child node
  //     // (note that some of these subsets may be empty!)

  //     let trainSplitResult = split.trainSplitResult;
  //     let testSplitResult = split.testSplitResult;
  //     let trainSubsetClassDistribution, testSubsetClassDistribution;

  //     console.log(`trainSplitResult.length === testSplitResult.length: ${trainSplitResult.length === testSplitResult.length}`);

  //     for (let i = 0; i < trainSplitResult.length; i++) {

  //       const trainSubset = trainSplitResult[i];
  //       trainSubsetClassDistribution = computeValueCounts(trainSubset, target, targetValues);

  //       const testSubset = testSplitResult[i];
  //       testSubsetClassDistribution = computeValueCounts(testSubset, target, targetValues);

  //       /* console.log("Creating a new child node with id " + this.nextFreeId); */
  //       children.push(
  //         new Node(
  //           // id
  //           this.nextFreeId, 
  //           // splitPredicate
  //           splitPredicate(i),
  //           // impurity - Gini impurity if trainSubset is NOT empty, else 0
  //           trainSubset.length ? gini(trainSubset, target, targetValues) : 0 , 
  //           // trainSamples - may be empty
  //           trainSubset,
  //           // numTrainSamples - may be 0
  //           trainSubset.length, 
  //           // trainClassDistribution
  //           trainSubsetClassDistribution,
  //           // testSamples - may be empty
  //           testSubset,
  //           // numTestSamples - may be 0
  //           testSubset.length, 
  //           // testClassDistribution
  //           testSubsetClassDistribution,
  //           // classLabel - majority class label in trainSubset if trainSubset is NOT empty, 
  //           //              else majority class label in parent
  //           trainSubset.length ? getMax(trainSubsetClassDistribution)[0] : getMax(currentNode.trainClassDistribution)[0] ,
  //           // feature
  //           null,
  //           // featureType
  //           null,
  //           // threshold
  //           null,
  //           // isPreview
  //           true,
  //           // children
  //           null
  //         )
  //       );
  //       this.nextFreeId++;
  //     }

  //     currentNode.children = children;
  //   }
  // }

}