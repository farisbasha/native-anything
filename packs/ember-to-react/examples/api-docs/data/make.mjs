#!/usr/bin/env node
// Writes the documentation data both sides of this proof read: rev-index/*.json and json-docs/**.json, in the format the
// original's Ember Data adapter and serializer expect (JSON:API documents, one per project, project version, class, namespace and
// module). The texts are written for this proof (short, invented descriptions with Markdown and code blocks); no file of
// ember-learn/ember-api-docs-data is copied (that repository has no licence file). Run it after a change and commit the output:
//   node data/make.mjs
// The output is deterministic: same input, same bytes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- helpers
const method = (o) => ({ itemtype: 'method', access: 'public', tagname: '', ...o });
const prop = (o) => ({ itemtype: 'property', access: 'public', tagname: '', ...o });
const event = (o) => ({ itemtype: 'event', access: 'public', tagname: '', ...o });
const inherit = (items, from, cls) =>
  items.map((i) => ({ ...i, class: cls, inherited: true, inheritedFrom: from }));

// ---------------------------------------------------------------- shared members
const coreFile = 'packages/@ember/object/core.ts';
const coreMethods = [
  method({
    file: coreFile,
    line: 321,
    name: 'init',
    description:
      'Called when an object is created. Does nothing by default; override it to set up state.\n\n```javascript\nimport EmberObject from \'@ember/object\';\n\nconst Person = EmberObject.extend({\n  init() {\n    this._super(...arguments);\n    this.greeting = `Hello, ${this.name}`;\n  }\n});\n```',
    module: '@ember/object/core',
  }),
  method({
    file: coreFile,
    line: 540,
    name: 'destroy',
    description: 'Tears the object down: sets `isDestroying` at once and `isDestroyed` at the end of the run loop.',
    return: { description: 'the receiver', type: 'EmberObject' },
    module: '@ember/object/core',
  }),
  method({
    file: coreFile,
    line: 588,
    name: 'willDestroy',
    description: 'Override it to release resources the object holds (timers, listeners) before it is destroyed.',
    module: '@ember/object/core',
  }),
  method({
    file: coreFile,
    line: 612,
    name: 'toString',
    description: 'A string for debugging, such as `<my-app@model:user::ember1024>`.',
    return: { description: 'a debug name', type: 'String' },
    module: '@ember/object/core',
  }),
];
const coreProps = [
  prop({
    file: coreFile,
    line: 355,
    name: 'concatenatedProperties',
    type: 'Array',
    default: 'null',
    description:
      'Names of the properties whose values are **joined** with the superclass value instead of replacing it.\n\n```javascript\nconst Bar = EmberObject.extend({\n  concatenatedProperties: [\'tags\'],\n  tags: [\'bar\']\n});\nconst FooBar = Bar.extend({ tags: [\'foo\'] });\n\nFooBar.create().tags; // [\'bar\', \'foo\']\n```',
    module: '@ember/object/core',
  }),
  prop({
    file: coreFile,
    line: 429,
    name: 'mergedProperties',
    type: 'Array',
    default: 'null',
    description: 'Names of the properties whose objects are merged with the superclass object.',
    module: '@ember/object/core',
  }),
  prop({
    file: coreFile,
    line: 498,
    name: 'isDestroyed',
    type: 'Boolean',
    default: 'false',
    description: '`true` once the object has been destroyed.',
    module: '@ember/object/core',
  }),
  prop({
    file: coreFile,
    line: 516,
    name: 'isDestroying',
    type: 'Boolean',
    default: 'false',
    description: '`true` from the moment `destroy` is called.',
    module: '@ember/object/core',
  }),
];
const objFile = 'packages/@ember/object/observable.ts';
const observableMethods = [
  method({
    file: objFile,
    line: 88,
    name: 'get',
    params: [{ name: 'keyName', description: 'the property to read', type: 'String' }],
    return: { description: 'the value of the property', type: 'Object' },
    description: 'Reads a property, running a computed property if it is one.\n\n```javascript\nperson.get(\'firstName\');\n```',
    module: '@ember/object/observable',
  }),
  method({
    file: objFile,
    line: 131,
    name: 'set',
    params: [
      { name: 'keyName', description: 'the property to write', type: 'String' },
      { name: 'value', description: 'the new value', type: 'Object' },
    ],
    return: { description: 'the value passed in', type: 'Object' },
    description: 'Writes a property and notifies everything that depends on it.',
    module: '@ember/object/observable',
  }),
  method({
    file: objFile,
    line: 174,
    name: 'incrementProperty',
    params: [
      { name: 'keyName', description: 'the property to change', type: 'String' },
      { name: 'increment', description: 'how much to add, 1 when left out', type: 'Number' },
    ],
    return: { description: 'the new value', type: 'Number' },
    description: 'Adds a number to a numeric property.',
    module: '@ember/object/observable',
  }),
  method({
    file: objFile,
    line: 211,
    name: 'notifyPropertyChange',
    params: [{ name: 'keyName', description: 'the property that changed', type: 'String' }],
    return: { description: 'the receiver', type: 'Observable' },
    description: 'Tells observers and the template that a property changed outside of `set`.',
    access: 'private',
    module: '@ember/object/observable',
  }),
  method({
    file: objFile,
    line: 248,
    name: 'getProperties',
    params: [{ name: 'list', description: 'the names of the properties', type: 'String...|Array' }],
    return: { description: 'an object with one key per name', type: 'Object' },
    description: 'Reads several properties at once.',
    deprecated: true,
    deprecationMessage: 'Read each property with a plain getter.',
    module: '@ember/object/observable',
  }),
];

// ---------------------------------------------------------------- ember 6.7.0
function emberClasses(version) {
  const v67 = version === '6.7.0';
  const classes = {
    CoreObject: {
      file: coreFile,
      line: 200,
      module: '@ember/object/core',
      since: '1.0.0',
      description:
        'The base of every Ember class. It gives `create`, `extend` and the life cycle hooks `init` and `willDestroy`.',
      methods: coreMethods.map((m) => ({ ...m, class: 'CoreObject' })),
      properties: coreProps.map((p) => ({ ...p, class: 'CoreObject' })),
      events: [],
    },
    EmberObject: {
      file: 'packages/@ember/object/index.ts',
      line: 162,
      module: '@ember/object',
      extends: 'CoreObject',
      uses: ['Observable'],
      since: '1.0.0',
      description:
        'The main base class of Ember objects. It is `CoreObject` with the `Observable` methods.\n\n```javascript\nimport EmberObject from \'@ember/object\';\n\nconst Person = EmberObject.extend({\n  name: \'Zoey\'\n});\n```',
      methods: [
        ...inherit(coreMethods, 'CoreObject', 'EmberObject'),
        ...inherit(observableMethods, 'Observable', 'EmberObject'),
      ],
      properties: inherit(coreProps, 'CoreObject', 'EmberObject'),
      events: [],
    },
    Component: {
      file: 'packages/@ember/component/index.ts',
      line: 117,
      module: '@ember/component',
      extends: 'Ember.CoreView',
      uses: ['Ember.ViewMixin', 'Ember.ActionSupport'],
      since: '1.0.0',
      description:
        'A classic component: a view that is isolated from its surroundings. Give it a template with the same name and use it with angle brackets.\n\n```handlebars\n<PersonProfile @person={{this.currentUser}} />\n```\n\nNew code should use `@glimmer/component` instead; classic components keep working.',
      methods: [
        method({
          file: 'packages/@ember/component/index.ts',
          line: 690,
          name: 'didInsertElement',
          class: 'Component',
          module: '@ember/component',
          description: 'Runs after the element of the component is in the document. A good place to measure it.',
        }),
        method({
          file: 'packages/@ember/component/index.ts',
          line: 712,
          name: 'willDestroyElement',
          class: 'Component',
          module: '@ember/component',
          description: 'Runs before the element is removed. Remove the listeners you added in `didInsertElement`.',
        }),
        method({
          file: 'packages/@ember/component/index.ts',
          line: 741,
          name: 'didReceiveAttrs',
          class: 'Component',
          module: '@ember/component',
          since: '1.13.0',
          description: 'Runs when the arguments change, on the first render too.',
        }),
        method({
          file: 'packages/@ember/component/index.ts',
          line: 803,
          name: 'rerender',
          class: 'Component',
          module: '@ember/component',
          access: 'protected',
          description: 'Renders the component again. You should never need it: change a tracked property instead.',
        }),
        method({
          file: 'packages/@ember/component/index.ts',
          line: 830,
          name: 'readDOMAttr',
          class: 'Component',
          module: '@ember/component',
          params: [{ name: 'name', description: 'the attribute', type: 'String' }],
          access: 'private',
          description: 'Reads an attribute of the element.',
        }),
        method({
          file: 'packages/@ember/component/index.ts',
          line: 866,
          name: 'sendAction',
          class: 'Component',
          module: '@ember/component',
          params: [
            { name: 'action', description: 'the name of the action', type: 'String' },
            { name: 'params', description: 'arguments for the action', type: '*' },
          ],
          deprecated: true,
          deprecationMessage: 'Pass a function and call it.',
          description: 'Calls an action that the parent passed by name.',
        }),
        ...inherit(coreMethods, 'CoreObject', 'Component'),
        ...inherit(observableMethods.slice(0, 2), 'Observable', 'Component'),
      ],
      properties: [
        prop({
          file: 'packages/@ember/component/index.ts',
          line: 905,
          name: 'tagName',
          type: 'String',
          default: "'div'",
          class: 'Component',
          module: '@ember/component',
          description: 'The tag of the element the component renders. An empty string renders no element.',
        }),
        prop({
          file: 'packages/@ember/component/index.ts',
          line: 931,
          name: 'classNames',
          type: 'Array',
          default: "['ember-view']",
          class: 'Component',
          module: '@ember/component',
          description: 'Classes for the element. This property is concatenated with the superclass value.',
        }),
        prop({
          file: 'packages/@ember/component/index.ts',
          line: 958,
          name: 'elementId',
          type: 'String',
          class: 'Component',
          module: '@ember/component',
          access: 'private',
          description: 'The `id` of the element.',
        }),
        ...inherit(coreProps, 'CoreObject', 'Component'),
      ],
      events: [
        event({
          file: 'packages/@ember/component/index.ts',
          line: 1012,
          name: 'click',
          class: 'Component',
          module: '@ember/component',
          params: [{ name: 'event', description: 'the browser event', type: 'Event' }],
          description: 'Called when the element is clicked, when the component defines it.',
        }),
        event({
          file: 'packages/@ember/component/index.ts',
          line: 1034,
          name: 'didRender',
          class: 'Component',
          module: '@ember/component',
          description: 'Sent after every render.',
        }),
      ],
    },
    Service: {
      file: 'packages/@ember/service/index.ts',
      line: 94,
      module: '@ember/service',
      extends: 'EmberObject',
      since: '1.10.0',
      description:
        'A service is an object that lives as long as the application and can be injected anywhere.\n\n```javascript\nimport Service from \'@ember/service\';\nimport { tracked } from \'@glimmer/tracking\';\n\nexport default class CartService extends Service {\n  @tracked items = [];\n\n  add(item) {\n    this.items = [...this.items, item];\n  }\n}\n```',
      methods: [
        ...inherit(coreMethods, 'CoreObject', 'Service'),
        ...inherit(observableMethods, 'Observable', 'Service'),
      ],
      properties: inherit(coreProps, 'CoreObject', 'Service'),
      events: [],
    },
    Route: {
      file: 'packages/@ember/routing/route.ts',
      line: 236,
      module: '@ember/routing/route',
      extends: 'EmberObject',
      uses: ['Ember.ActionHandler', 'Evented'],
      since: '1.0.0',
      description:
        'A route loads the data of one part of the application and decides what is shown. The `model` hook returns the data; the template receives it as `@model`.',
      methods: [
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1120,
          name: 'model',
          class: 'Route',
          module: '@ember/routing/route',
          params: [
            { name: 'params', description: 'the dynamic segments and query parameters of the address', type: 'Object' },
            { name: 'transition', description: 'the transition in progress', type: 'Transition' },
          ],
          return: { description: 'the model, or a promise of it', type: 'Any | Promise<any>' },
          description:
            'Returns the data of the route. When it returns a promise, the router waits for it.\n\n```javascript\nexport default class PostRoute extends Route {\n  @service store;\n\n  model(params) {\n    return this.store.findRecord(\'post\', params.post_id);\n  }\n}\n```',
        }),
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1018,
          name: 'beforeModel',
          class: 'Route',
          module: '@ember/routing/route',
          params: [{ name: 'transition', description: 'the transition in progress', type: 'Transition' }],
          return: { description: 'a promise to wait for, if any', type: 'Any | Promise<any>' },
          description: 'Runs before `model`. Redirect here when the data does not matter, for example to a sign-in page.',
        }),
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1066,
          name: 'afterModel',
          class: 'Route',
          module: '@ember/routing/route',
          params: [
            { name: 'resolvedModel', description: 'the value `model` returned', type: 'Object' },
            { name: 'transition', description: 'the transition in progress', type: 'Transition' },
          ],
          return: { description: 'a promise to wait for, if any', type: 'Any | Promise<any>' },
          description: 'Runs after the model is resolved.',
        }),
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1198,
          name: 'setupController',
          class: 'Route',
          module: '@ember/routing/route',
          params: [
            { name: 'controller', description: 'the controller of the route', type: 'Controller' },
            { name: 'model', description: 'the model', type: 'Object' },
          ],
          description: 'Puts the model on the controller. Call `super` when you override it.',
        }),
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1402,
          name: 'transitionTo',
          class: 'Route',
          module: '@ember/routing/route',
          params: [
            { name: 'name', description: 'the route to go to', type: 'String' },
            { name: 'models', description: 'the models of its dynamic segments', type: '...Object' },
          ],
          return: { description: 'the transition', type: 'Transition' },
          deprecated: true,
          deprecationMessage: 'Use the router service.',
          description: 'Moves to another route.',
        }),
        method({
          file: 'packages/@ember/routing/route.ts',
          line: 1480,
          name: 'serialize',
          class: 'Route',
          module: '@ember/routing/route',
          params: [{ name: 'model', description: 'the model of the route', type: 'Object' }],
          return: { description: 'the dynamic segments', type: 'Object' },
          access: 'protected',
          description: 'Turns a model back into the dynamic segments of the address.',
        }),
        ...inherit(coreMethods, 'CoreObject', 'Route'),
        ...inherit(observableMethods.slice(0, 2), 'Observable', 'Route'),
      ],
      properties: [
        prop({
          file: 'packages/@ember/routing/route.ts',
          line: 312,
          name: 'queryParams',
          type: 'Object',
          default: '{}',
          class: 'Route',
          module: '@ember/routing/route',
          description: 'How each query parameter of the controller behaves: `refreshModel`, `replace`, `as`.',
        }),
        prop({
          file: 'packages/@ember/routing/route.ts',
          line: 368,
          name: 'templateName',
          type: 'String',
          default: 'null',
          class: 'Route',
          module: '@ember/routing/route',
          since: '1.4.0',
          description: 'The template to render, when it is not the one named after the route.',
        }),
        ...inherit(coreProps.slice(0, 2), 'CoreObject', 'Route'),
      ],
      events: [
        event({
          file: 'packages/@ember/routing/route.ts',
          line: 560,
          name: 'activate',
          class: 'Route',
          module: '@ember/routing/route',
          since: '1.9.0',
          description: 'Sent when the router enters the route.',
        }),
        event({
          file: 'packages/@ember/routing/route.ts',
          line: 576,
          name: 'deactivate',
          class: 'Route',
          module: '@ember/routing/route',
          since: '1.9.0',
          description: 'Sent when the router leaves the route.',
        }),
      ],
    },
    Helper: {
      file: 'packages/@ember/component/helper.ts',
      line: 88,
      module: '@ember/helper',
      extends: 'EmberObject',
      since: '1.13.0',
      description:
        'A class-based helper: a function for templates that can hold state and use services.\n\n```javascript\nimport Helper from \'@ember/component/helper\';\n\nexport default class FormatCurrency extends Helper {\n  compute([cents], { symbol = \'$\' }) {\n    return `${symbol}${(cents / 100).toFixed(2)}`;\n  }\n}\n```',
      methods: [
        method({
          file: 'packages/@ember/component/helper.ts',
          line: 140,
          name: 'compute',
          class: 'Helper',
          module: '@ember/helper',
          params: [
            { name: 'positional', description: 'the positional arguments', type: 'Array' },
            { name: 'named', description: 'the named arguments', type: 'Object' },
          ],
          return: { description: 'the value shown in the template', type: 'Any' },
          description: 'Returns the value of the helper. Called again when an argument changes.',
        }),
        method({
          file: 'packages/@ember/component/helper.ts',
          line: 171,
          name: 'recompute',
          class: 'Helper',
          module: '@ember/helper',
          since: '1.13.0',
          description: 'Asks for `compute` to run again, for example when a service it reads changed.',
        }),
        ...inherit(coreMethods, 'CoreObject', 'Helper'),
      ],
      properties: inherit(coreProps.slice(0, 2), 'CoreObject', 'Helper'),
      events: [],
    },
    ComputedProperty: {
      file: 'packages/@ember/-internals/metal/lib/computed.ts',
      line: 132,
      module: '@ember/object',
      extends: 'ComputedDescriptor',
      description:
        'A property whose value is computed by a function and cached until one of its dependent keys changes.\n\n```javascript\nimport { computed } from \'@ember/object\';\n\nclass Person {\n  @computed(\'firstName\', \'lastName\')\n  get fullName() {\n    return `${this.firstName} ${this.lastName}`;\n  }\n}\n```',
      methods: [
        method({
          file: 'packages/@ember/-internals/metal/lib/computed.ts',
          line: 450,
          name: 'readOnly',
          class: 'ComputedProperty',
          module: '@ember/object',
          return: { description: 'this', type: 'ComputedProperty' },
          description: 'Makes setting the property throw.',
        }),
        method({
          file: 'packages/@ember/-internals/metal/lib/computed.ts',
          line: 488,
          name: 'meta',
          class: 'ComputedProperty',
          module: '@ember/object',
          params: [{ name: 'meta', description: 'data to keep with the property', type: 'Object' }],
          access: 'private',
          description: 'Stores data on the property.',
        }),
      ],
      properties: [],
      events: [],
    },
    EmberArray: {
      file: 'packages/@ember/array/index.ts',
      line: 210,
      module: '@ember/array',
      uses: ['Enumerable'],
      since: '1.0.0',
      description: 'The array methods Ember adds: iteration, filtering and observing helpers that work on any array-like object.',
      methods: [
        method({
          file: 'packages/@ember/array/index.ts',
          line: 640,
          name: 'forEach',
          class: 'EmberArray',
          module: '@ember/array',
          params: [
            { name: 'callback', description: 'called with each item, its index and the array', type: 'Function' },
            { name: 'target', description: '`this` of the callback', type: 'Object' },
          ],
          return: { description: 'the receiver', type: 'Object' },
          description: 'Calls a function for each item.',
        }),
        method({
          file: 'packages/@ember/array/index.ts',
          line: 702,
          name: 'mapBy',
          class: 'EmberArray',
          module: '@ember/array',
          params: [{ name: 'key', description: 'the property to read', type: 'String' }],
          return: { description: 'the values', type: 'Array' },
          description: 'Returns the value of one property of every item.\n\n```javascript\npeople.mapBy(\'name\'); // [\'Ann\', \'Bo\']\n```',
        }),
        method({
          file: 'packages/@ember/array/index.ts',
          line: 760,
          name: 'filterBy',
          class: 'EmberArray',
          module: '@ember/array',
          params: [
            { name: 'key', description: 'the property to test', type: 'String' },
            { name: 'value', description: 'the value it must have; any truthy value when left out', type: '*' },
          ],
          return: { description: 'the matching items', type: 'Array' },
          description: 'Returns the items whose property has the value.',
        }),
        method({
          file: 'packages/@ember/array/index.ts',
          line: 812,
          name: 'uniqBy',
          class: 'EmberArray',
          module: '@ember/array',
          params: [{ name: 'key', description: 'the property that must be unique', type: 'String,Function' }],
          return: { description: 'the items, without duplicates', type: 'EmberArray' },
          since: '2.0.0',
          description: 'Returns the items with duplicates of a property removed.',
        }),
      ],
      properties: [
        prop({
          file: 'packages/@ember/array/index.ts',
          line: 590,
          name: 'length',
          type: 'Number',
          class: 'EmberArray',
          module: '@ember/array',
          description: 'The number of items.',
        }),
        prop({
          file: 'packages/@ember/array/index.ts',
          line: 612,
          name: 'firstObject',
          type: 'Object | undefined',
          class: 'EmberArray',
          module: '@ember/array',
          deprecated: true,
          deprecationMessage: 'Use `array[0]`.',
          description: 'The first item.',
        }),
      ],
      events: [],
    },
    'Ember.Templates.helpers': {
      file: 'packages/@ember/-internals/glimmer/lib/helpers/each.ts',
      line: 12,
      module: 'ember',
      description: 'The helpers every template can use without importing them.',
      methods: [
        method({
          file: 'packages/@ember/-internals/glimmer/lib/syntax/each.ts',
          line: 30,
          name: 'each',
          class: 'Ember.Templates.helpers',
          module: 'ember',
          description:
            'Renders its block once for each item.\n\n```handlebars\n<ul>\n  {{#each this.people as |person|}}\n    <li>{{person.name}}</li>\n  {{else}}\n    <li>Nobody yet</li>\n  {{/each}}\n</ul>\n```',
        }),
        method({
          file: 'packages/@ember/-internals/glimmer/lib/modifiers/on.ts',
          line: 18,
          name: 'on',
          class: 'Ember.Templates.helpers',
          module: 'ember',
          since: '3.11.0',
          params: [
            { name: 'event', description: 'the event name', type: 'String' },
            { name: 'handler', description: 'the function to call', type: 'Function' },
          ],
          description: 'A modifier that adds an event listener to an element.\n\n```handlebars\n<button {{on "click" this.save}}>Save</button>\n```',
        }),
        method({
          file: 'packages/@ember/-internals/glimmer/lib/helpers/if-unless.ts',
          line: 40,
          name: 'if',
          class: 'Ember.Templates.helpers',
          module: 'ember',
          description: 'Renders its block, or returns its second argument, when the condition is truthy.',
        }),
      ],
      properties: [],
      events: [],
    },
    Container: {
      file: 'packages/@ember/-internals/container/lib/container.ts',
      line: 55,
      module: '@ember/-internals/container',
      access: 'private',
      description: 'Creates and caches the objects the registry describes. Private: use the owner API.',
      methods: [
        method({
          file: 'packages/@ember/-internals/container/lib/container.ts',
          line: 120,
          name: 'lookup',
          class: 'Container',
          module: '@ember/-internals/container',
          access: 'private',
          params: [{ name: 'fullName', description: 'such as `service:session`', type: 'String' }],
          return: { description: 'the instance', type: 'Any' },
          description: 'Returns the instance registered under a full name.',
        }),
      ],
      properties: [],
      events: [],
    },
    Registry: {
      file: 'packages/@ember/-internals/container/lib/registry.ts',
      line: 40,
      module: '@ember/-internals/container',
      access: 'private',
      description: 'Holds the factories of the application by full name.',
      methods: [],
      properties: [],
      events: [],
    },
    '@glimmer/tracking': {
      file: 'packages/@glimmer/tracking/index.ts',
      line: 1,
      module: '@glimmer/tracking',
      description: '',
      methods: [
        method({
          file: 'packages/@glimmer/tracking/index.ts',
          line: 14,
          name: 'tracked',
          static: 1,
          class: '@glimmer/tracking',
          module: '@glimmer/tracking',
          since: '3.13.0',
          description:
            'Marks a class field as tracked: templates and getters that read it update when it changes.\n\n```javascript\nimport { tracked } from \'@glimmer/tracking\';\n\nclass Counter {\n  @tracked count = 0;\n}\n```',
        }),
        method({
          file: 'packages/@glimmer/tracking/index.ts',
          line: 98,
          name: 'cached',
          static: 1,
          class: '@glimmer/tracking',
          module: '@glimmer/tracking',
          since: '4.1.0',
          description: 'Caches a getter until a tracked value it read changes.',
        }),
      ],
      properties: [],
      events: [],
    },
    '@ember/object/computed': {
      file: 'packages/@ember/object/lib/computed/computed_macros.ts',
      line: 1,
      module: '@ember/object/computed',
      description: '',
      methods: [
        method({
          file: 'packages/@ember/object/lib/computed/computed_macros.ts',
          line: 60,
          name: 'alias',
          static: 1,
          class: '@ember/object/computed',
          module: '@ember/object/computed',
          params: [{ name: 'dependentKey', description: 'the property to alias', type: 'String' }],
          return: { description: 'a computed property', type: 'ComputedProperty' },
          description: 'A computed property that reads and writes another property.',
        }),
        method({
          file: 'packages/@ember/object/lib/computed/computed_macros.ts',
          line: 112,
          name: 'not',
          static: 1,
          class: '@ember/object/computed',
          module: '@ember/object/computed',
          params: [{ name: 'dependentKey', description: 'the property to negate', type: 'String' }],
          return: { description: 'a computed property', type: 'ComputedProperty' },
          description: 'A computed property that is the negation of another one.',
        }),
      ],
      properties: [],
      events: [],
    },
  };
  if (v67) {
    classes.RouterService = {
      file: 'packages/@ember/routing/router-service.ts',
      line: 60,
      module: '@ember/routing/router-service',
      extends: 'Service',
      since: '2.15.0',
      description:
        'The public API of the router: move between routes and read where the application is.\n\n```javascript\nexport default class NavController extends Controller {\n  @service router;\n\n  @action\n  goHome() {\n    this.router.transitionTo(\'index\');\n  }\n}\n```',
      methods: [
        method({
          file: 'packages/@ember/routing/router-service.ts',
          line: 220,
          name: 'transitionTo',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          params: [
            { name: 'routeNameOrUrl', description: 'the route or the address', type: 'String' },
            { name: 'models', description: 'the models of its dynamic segments', type: '...Object' },
            { name: 'options', description: 'with `queryParams`', type: 'Object' },
          ],
          return: { description: 'the transition', type: 'Transition' },
          since: '2.15.0',
          description: 'Moves to a route or an address and adds a history entry.',
        }),
        method({
          file: 'packages/@ember/routing/router-service.ts',
          line: 288,
          name: 'replaceWith',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          params: [{ name: 'routeNameOrUrl', description: 'the route or the address', type: 'String' }],
          return: { description: 'the transition', type: 'Transition' },
          since: '2.15.0',
          description: 'Like `transitionTo`, but replaces the current history entry.',
        }),
        method({
          file: 'packages/@ember/routing/router-service.ts',
          line: 341,
          name: 'urlFor',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          params: [{ name: 'routeName', description: 'the route', type: 'String' }],
          return: { description: 'the address', type: 'String' },
          since: '2.15.0',
          description: 'Returns the address of a route without moving there.',
        }),
        ...inherit(coreMethods.slice(0, 2), 'CoreObject', 'RouterService'),
      ],
      properties: [
        prop({
          file: 'packages/@ember/routing/router-service.ts',
          line: 140,
          name: 'currentRouteName',
          type: 'String',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          since: '2.15.0',
          description: 'The name of the active leaf route, such as `blog.post`.',
        }),
        prop({
          file: 'packages/@ember/routing/router-service.ts',
          line: 166,
          name: 'currentURL',
          type: 'String',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          since: '2.15.0',
          description: 'The current address, with its query string.',
        }),
      ],
      events: [
        event({
          file: 'packages/@ember/routing/router-service.ts',
          line: 420,
          name: 'routeDidChange',
          class: 'RouterService',
          module: '@ember/routing/router-service',
          since: '3.6.0',
          params: [{ name: 'transition', description: 'the finished transition', type: 'Transition' }],
          description: 'Sent when a transition has finished.',
        }),
      ],
    };
  } else {
    // 6.6.0: an older text for one class, to see the version in the page
    classes.Service.description = 'A service is an object that lives as long as the application.';
  }
  return classes;
}

const emberNamespaces = {
  Instrumentation: {
    file: 'packages/@ember/instrumentation/index.ts',
    line: 20,
    module: '@ember/instrumentation',
    access: 'public',
    description: 'Hooks to measure how long parts of the application take.',
    methods: [
      method({
        file: 'packages/@ember/instrumentation/index.ts',
        line: 120,
        name: 'subscribe',
        class: 'Instrumentation',
        module: '@ember/instrumentation',
        params: [
          { name: 'pattern', description: 'the event names, such as `render.*`', type: 'String' },
          { name: 'object', description: 'with `before` and `after` functions', type: 'Object' },
        ],
        return: { description: 'a subscriber to pass to `unsubscribe`', type: 'Subscriber' },
        description: 'Listens to instrumented events.',
      }),
    ],
    properties: [],
    events: [],
  },
  FEATURES: {
    file: 'packages/@ember/canary-features/index.ts',
    line: 10,
    module: '@ember/canary-features',
    access: 'private',
    description: 'The feature flags of this build. Private.',
    methods: [],
    properties: [
      prop({
        file: 'packages/@ember/canary-features/index.ts',
        line: 30,
        name: 'EMBER_EXAMPLE_FLAG',
        type: 'Boolean',
        class: 'FEATURES',
        module: '@ember/canary-features',
        access: 'private',
        description: 'An example flag.',
      }),
    ],
    events: [],
  },
};

function emberModules(classes) {
  const byModule = (m) => Object.keys(classes).filter((c) => classes[c].module === m && !classes[c].access);
  const privBy = (m) => Object.keys(classes).filter((c) => classes[c].module === m && classes[c].access === 'private');
  const mod = (name, o) => ({
    name,
    submodules: {},
    publicclasses: byModule(name).filter((c) => !c.startsWith('@')),
    privateclasses: privBy(name),
    namespaces: {},
    staticfunctions: {},
    allstaticfunctions: {},
    file: `packages/${name}/index.ts`,
    line: 1,
    description: '',
    ...o,
  });
  const fn = (cls) => classes[cls].methods.filter((m) => m.static === 1);
  return {
    '@ember/component': mod('@ember/component', {
      description: 'Classic components and the helpers that build them.',
      submodules: { '@ember/component/template-only': 1 },
    }),
    '@ember/service': mod('@ember/service', {
      description: 'Services and the `service` decorator that injects them.\n\n```javascript\nimport { service } from \'@ember/service\';\n```',
    }),
    '@ember/routing/route': mod('@ember/routing/route', { parent: '@ember/routing', description: 'The `Route` class.' }),
    '@ember/routing/router-service': mod('@ember/routing/router-service', {
      parent: '@ember/routing',
      description: 'The router service.',
    }),
    '@ember/object': mod('@ember/object', {
      description: 'The object model: `EmberObject`, `computed`, `get` and `set`.',
      submodules: { '@ember/object/core': 1, '@ember/object/computed': 1 },
    }),
    '@ember/object/core': mod('@ember/object/core', { parent: '@ember/object', description: 'The `CoreObject` class.' }),
    '@ember/object/computed': mod('@ember/object/computed', {
      parent: '@ember/object',
      description: 'Macros for common computed properties.',
      staticfunctions: { '@ember/object/computed': fn('@ember/object/computed') },
      allstaticfunctions: { '@ember/object/computed': fn('@ember/object/computed') },
    }),
    '@ember/helper': mod('@ember/helper', { description: 'Helpers: class-based ones and the functions to define them.' }),
    '@ember/array': mod('@ember/array', { description: 'Array helpers and the `EmberArray` mixin.' }),
    '@glimmer/component': mod('@glimmer/component', {
      description:
        'Glimmer components: plain classes with tracked state, arguments in `this.args` and no element of their own.\n\n```javascript\nimport Component from \'@glimmer/component\';\n\nexport default class Greeting extends Component {\n  get text() {\n    return `Hello, ${this.args.name}!`;\n  }\n}\n```',
    }),
    '@glimmer/tracking': mod('@glimmer/tracking', {
      description: 'Tracked state.',
      staticfunctions: { '@glimmer/tracking': fn('@glimmer/tracking').filter((m) => m.name === 'tracked') },
      allstaticfunctions: { '@glimmer/tracking': fn('@glimmer/tracking') },
    }),
    '@ember/instrumentation': mod('@ember/instrumentation', {
      description: 'Instrumentation hooks.',
      namespaces: { Instrumentation: 1 },
    }),
    ember: mod('ember', { description: 'The global `Ember` namespace and the built-in template helpers.' }),
    '@ember/-internals/container': mod('@ember/-internals/container', {
      access: 'private',
      description: 'The dependency injection container. Private.',
    }),
    '@ember/canary-features': mod('@ember/canary-features', {
      access: 'private',
      description: 'Feature flags. Private.',
      namespaces: { FEATURES: 1 },
    }),
  };
}

// ---------------------------------------------------------------- ember-data 4.12.0
const dataClasses = {
  Store: {
    file: '../packages/store/src/-private/store-service.ts',
    line: 180,
    module: '@ember-data/store',
    extends: 'Service',
    since: '1.0.0',
    description: 'The store holds every record the application loaded and asks the adapter for the rest.',
    methods: [
      method({
        file: '../packages/store/src/-private/store-service.ts',
        line: 1240,
        name: 'findRecord',
        class: 'Store',
        module: '@ember-data/store',
        params: [
          { name: 'type', description: 'the model name', type: 'String' },
          { name: 'id', description: 'the id of the record', type: 'String|Integer' },
          { name: 'options', description: 'such as `include` and `reload`', type: 'Object' },
        ],
        return: { description: 'the record', type: 'Promise' },
        since: '1.13.0',
        description: 'Returns a record, from the cache or from the adapter.',
      }),
      method({
        file: '../packages/store/src/-private/store-service.ts',
        line: 1702,
        name: 'peekRecord',
        class: 'Store',
        module: '@ember-data/store',
        params: [
          { name: 'type', description: 'the model name', type: 'String' },
          { name: 'id', description: 'the id of the record', type: 'String|Integer' },
        ],
        return: { description: 'the record, or `null`', type: 'Model|null' },
        since: '1.13.0',
        description: 'Returns a record only if it is already loaded.',
      }),
    ],
    properties: [],
    events: [],
  },
  Model: {
    file: '../packages/model/src/-private/model.js',
    line: 94,
    module: '@ember-data/model',
    since: '1.0.0',
    description: 'A record: attributes declared with `@attr` and relationships with `@belongsTo` and `@hasMany`.',
    methods: [],
    properties: [],
    events: [],
  },
};
const dataModules = {
  'ember-data-overview': {
    name: 'ember-data-overview',
    submodules: {},
    publicclasses: [],
    privateclasses: [],
    namespaces: {},
    staticfunctions: {},
    allstaticfunctions: {},
    file: '../packages/-ember-data/addon/index.ts',
    line: 1,
    description:
      'EmberData is a library for managing the data of an application: records in a store, loaded through adapters and serializers.\n\n```javascript\nconst post = await this.store.findRecord(\'post\', \'1\');\n```',
  },
  '@ember-data/store': {
    name: '@ember-data/store',
    submodules: {},
    publicclasses: ['Store'],
    privateclasses: [],
    namespaces: {},
    staticfunctions: {},
    allstaticfunctions: {},
    file: '../packages/store/src/index.ts',
    line: 1,
    description: 'The store.',
  },
  '@ember-data/model': {
    name: '@ember-data/model',
    submodules: {},
    publicclasses: ['Model'],
    privateclasses: [],
    namespaces: {},
    staticfunctions: {},
    allstaticfunctions: {},
    file: '../packages/model/src/index.ts',
    line: 1,
    description: 'Models and the `attr`, `belongsTo` and `hasMany` decorators.',
  },
};

// ---------------------------------------------------------------- writers
const written = [];
function write(rel, doc) {
  const file = path.join(here, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  written.push(rel);
}

function versionDocs(project, version, classes, namespaces, modules) {
  const pv = `${project}-${version}`;
  const ref = (type, name) => ({ id: `${pv}-${name}`, type });
  const isPrivate = (o) => o.access === 'private';
  const classNames = Object.keys(classes);
  const nsNames = Object.keys(namespaces);
  const modNames = Object.keys(modules);
  const meta = { class: {}, namespace: {}, module: {}, missing: {} };
  for (const c of classNames) meta.class[`${pv}-${c}`] = `${pv}-${c}`;
  for (const n of nsNames) meta.namespace[`${pv}-${n}`] = `${pv}-${n}`;
  for (const m of modNames) meta.module[`${pv}-${m}`] = `${pv}-${m}`;
  write(`rev-index/${pv}.json`, {
    data: {
      id: pv,
      type: 'project-version',
      attributes: { version },
      relationships: {
        classes: { data: classNames.map((c) => ref('class', c)) },
        namespaces: { data: nsNames.map((n) => ref('namespace', n)) },
        modules: { data: modNames.map((m) => ref('module', m)) },
        project: { data: { id: project, type: 'project' } },
        'private-classes': { data: classNames.filter((c) => isPrivate(classes[c])).map((c) => ref('class', c)) },
        'public-classes': { data: classNames.filter((c) => !isPrivate(classes[c])).map((c) => ref('class', c)) },
        'private-namespaces': { data: nsNames.filter((n) => isPrivate(namespaces[n])).map((n) => ref('namespace', n)) },
        'public-namespaces': { data: nsNames.filter((n) => !isPrivate(namespaces[n])).map((n) => ref('namespace', n)) },
        'private-modules': { data: modNames.filter((m) => isPrivate(modules[m])).map((m) => ref('module', m)) },
        'public-modules': { data: modNames.filter((m) => !isPrivate(modules[m])).map((m) => ref('module', m)) },
      },
    },
    meta,
  });
  const entity = (type, plural, name, attrs, parent) => {
    const relationships = {
      'project-version': { data: { id: pv, type: 'project-version' } },
    };
    if (type !== 'module') {
      relationships.module = { data: { id: `${pv}-${attrs.module}`, type: 'module' } };
      if (parent && classes[parent])
        relationships['parent-class'] = { data: { id: `${pv}-${parent}`, type: 'class' } };
      else relationships['parent-class'] = { data: null };
    }
    const { name: _n, ...rest } = attrs;
    write(`json-docs/${project}/${version}/${plural}/${pv}-${name}.json`, {
      data: {
        id: `${pv}-${name}`,
        type,
        attributes: {
          name,
          shortname: name,
          classitems: [],
          plugins: [],
          extensions: [],
          plugin_for: [],
          extension_for: [],
          namespace: '',
          tagname: '',
          methods: [],
          properties: [],
          events: [],
          ...rest,
        },
        relationships,
      },
    });
  };
  for (const c of classNames) entity('class', 'classes', c, classes[c], classes[c].extends);
  for (const n of nsNames) entity('namespace', 'namespaces', n, namespaces[n]);
  for (const m of modNames) entity('module', 'modules', m, modules[m]);
}

function projectDoc(project, githubUrl, versions) {
  write(`rev-index/${project}.json`, {
    data: {
      id: project,
      type: 'project',
      attributes: { 'github-url': githubUrl },
      relationships: {
        'project-versions': { data: versions.map((v) => ({ id: `${project}-${v}`, type: 'project-version' })) },
      },
    },
    meta: { availableVersions: versions },
  });
}

for (const dir of ['rev-index', 'json-docs']) fs.rmSync(path.join(here, dir), { recursive: true, force: true });
const emberVersions = ['6.7.0', '6.6.0'];
projectDoc('ember', 'https://github.com/emberjs/ember.js', emberVersions);
for (const v of emberVersions) {
  const classes = emberClasses(v);
  versionDocs('ember', v, classes, emberNamespaces, emberModules(classes));
}
projectDoc('ember-data', 'https://github.com/emberjs/data', ['4.12.0']);
versionDocs('ember-data', '4.12.0', dataClasses, {}, dataModules);
console.log(`${written.length} files`);
