import React from "./jsx.js";
import { DataDisplay, Fraction, util, editing, Editable } from "./reactiveDisplay.js";
// import { controlButtons } from "./characterControls.js";
import { statNames, statToSkillMap, skillToStatMap, skillNames, hitDiceTable, contentEditableValue } from "./globalConsts.js";
import { ui } from "./characterUiLayer.js";
import { controlButtons } from "./characterControls.js";

export default function({ characterData, ownerDisplayName, title}) {
    // document.getElementById("title").innerText = title;

    // #region Simple Character Data
    const characterName = new DataDisplay({
        element: ui.name,
        property: "name",
        autoResize: true,
    });
    // const ripName = new DataDisplay({
    //     element: document.getElementById("rip-name"),
    //     getDefault: () => characterName.value,
    //     listenTo: [ characterName ],
    //     editable: Editable.NEVER,
    // });
    characterName.addChangeListener((_, str) => document.title = str + " Character Sheet");
    document.title = characterData.name + " Character Sheet";
    
    const characterLevel = classes => classes.reduce((total, c) => total + c.level, 0);
    
    const classAndLvl = new DataDisplay({
        element: ui.classAndLevel,
        property: "classes",
        dataFromString: str => {
            const regex = /^\s*([^\n/]+?)\s+(1?[1-9]|[12]0)\s*$/;
            let data = [];
            for (let readClass of str.split("/")) {
                let parsed = readClass.match(regex);
                
                data.push({"class": parsed[1], level: +parsed[2]});
            }
    
            return data;
        },
        validate: arr => arr.length !== 0 && characterLevel(arr) <= 20,
        dataToString: data => data.map(d => `${d["class"]} ${d.level}`).join(" / "),
    });
    
    Object.defineProperty(classAndLvl, "characterLevel", {
        get() {
            return characterLevel(classAndLvl.value);
        },
        enumerable: true,
    });
    
    const background = new DataDisplay({
        element: ui.background,
        property: "background",
    });
    
    const playerName = new DataDisplay({
        element: ui.playerName,
        dataObject: { ownerDisplayName },
        property: "ownerDisplayName",
        editable: Editable.NEVER,
    })
    
    const race = new DataDisplay({
        element: ui.race,
        property: "race",
    });
    
    // const alignment = new DataDisplay({
    //     element: ui.alignment,
    //     property: "alignment",
    // })

    // TODO More`
    
    const xp = new DataDisplay({
        element: ui.xp,
        property: "xp",
        dataFromString: util.unsignedParseInt,
        editable: Editable.ALWAYS,
    });

    const stats = {};

    for (let statName of statNames) {
        stats[statName] = {};
        const stat = ui.stats[statName].stat = new DataDisplay({
            element: ui.stats[statName].value,
            validate: n => n > 0 && n <= 20,
            dataObject: characterData.stats, 
            property: statName, 
            dataFromString: util.betterParseInt,
        });
        const mod = stats[statName].mod = new DataDisplay({
            element: ui.stats[statName].modifier,
            getDefault: () => Math.floor((stat.value - 10) / 2),
            dataToString: util.signedIntToStr,
            listenTo: [ stat ],
            editable: Editable.NEVER,
        });

        // stat.addInvalidationListener((_, isValid) => {
        //     block.classList[isValid ? "remove" : "add"]("invalid");
        // });
    }

    const proficiencyBonus = new DataDisplay({
        element: ui.proficiencyBonus,
        getDefault: () => Math.floor((classAndLvl.characterLevel - 1) / 4) + 2,
        dataToString: n => "+" + n,
        listenTo: [ classAndLvl ],
        editable: Editable.NEVER,
    });

    class Proficiency {
        constructor(group, name, stat) {
            const statMod = stats[stat].mod;
            const bonus = this.bonus = new DataDisplay({
                element: ui[group][name].bonus,
                getDefault: () => statMod.value
                    + (characterData[group].proficiencies.indexOf(name) === -1 ? 0 : proficiencyBonus.value),
                dataObject: characterData[group].bonuses,
                property: name,
                dataToString: util.signedIntToStr,
                dataFromString: util.betterParseInt,
                validate: n => !isNaN(n),
                listenTo: [ statMod, proficiencyBonus ],
            });
    
            const checkbox = this.checkbox = ui[group][name].proficiencyCheckbox;
    
            editing.ui.editingMode.push(checkbox);
    
            checkbox.boolValue = characterData[group].proficiencies.indexOf(name) >= 0;
    
            checkbox.addEventListener("input", () => {
                if (checkbox.boolValue) {
                    characterData[group].proficiencies.push(name);
                }
                else {
                    characterData[group].proficiencies.splice(characterData[group].proficiencies.indexOf(name), 1);
                }
    
                bonus.update();
            });
        }
    }
    
    const skills = {};
    for (let skill of skillNames) {
        const skillData = new Proficiency("skills", skill, skillToStatMap[skill]);
        skills[skill] = skillData;
    }

    const passiveSkills = {};
    for (let skill of skillNames) {
        passiveSkills[skill] = new DataDisplay({
            element: ui.passiveSkills[skill],
            getDefault: () => 10 + skills[skill].bonus.value,
            listenTo: [ skills[skill].bonus ],
            editable: Editable.NEVER,
        });
    }
    
    const savingThrows = [];
    for (let stat of statNames) {
        const savingThrowData = new Proficiency("savingThrows", stat, stat);
        savingThrows.push(savingThrowData);
    }

    const inspiration = ui.inspiration;
    if (characterData.inspiration) {
        inspiration.boolValue = true;
    }
    inspiration.addEventListener("change", () => {
        characterData.inspiration = inspiration.boolValue;
        editing.characterChanged();
    });
    editing.ui.alwaysEditing.push(inspiration);

    const ac = new DataDisplay({
        element: ui.ac,
        property: "ac",
        dataFromString: util.unsignedParseInt,
        validate: n => n > 0,
        listenTo: [ stats.Dexterity.mod ],
        autoResize: true,
    });
    const initiative = new DataDisplay({
        element: ui.initiative,
        getDefault: () => stats.Dexterity.mod.value,
        dataToString: util.signedIntToStr,
        editable: Editable.NEVER,
        listenTo: [ stats.Dexterity.mod ],
    });
    const speed = new DataDisplay({
        element: ui.speed,
        property: "speed",
        dataFromString: util.unsignedParseInt,
        validate: n => n > 0,
        autoResize: true,
    });
    const tempHp = new DataDisplay({
        element: ui.hp.temp,
        property: "tempHp",
        dataFromString: util.unsignedParseInt,
        validate: n => n >= 0,
        editable: Editable.ALWAYS,
    });

    function hitDieFromString(str) {
        let [ n, d, err ] = str.split("d");
        if (err || !n || !d) {
            throw new Error();
        }
        return {d: util.unsignedParseInt(d), n: util.unsignedParseInt(n)};
    }
    function hitDieToString(die) {
        return `${die.n}d${die.d}`;
    }
    const hitDiceArgs = {
        dataFromString: str => str.split("+").map(hitDieFromString),
        dataToString: dice => dice.map(hitDieToString).join("+"),
    }
    const totalHitDice = new DataDisplay({
        ...hitDiceArgs,
        element: ui.hitDice.max,
        property: "hitDiceTotal",
        validate: val => val.map(({n}) => n).reduce((sum, v) => sum + v) === classAndLvl.characterLevel,
        getDefault: () => {
            const v = [];
            for (let c of classAndLvl.value) {
                const d = hitDiceTable[c.class.toLowerCase()];
                if (!d) {
                    return null;
                }
                v.push({ n: c.level, d });
            }
            return v;
        },
        listenTo: [ classAndLvl ],
    });
    const hitDice = new DataDisplay({
        ...hitDiceArgs,
        element: ui.hitDice.current,
        property: "hitDice",
        validate: val => {
            const total = totalHitDice.value;
            let i = 0;
            for (let j = 0; j < total.length; j++) {{
                if (i >= val.length) {
                    break;
                }
                if (val[i]?.d === total[j].d && val[i]?.n <= total[j].n) {
                    i++;
                }
            }}
            return i === val.length;
        }, 
        getDefault: () => totalHitDice.value,
        listenTo: [ classAndLvl, totalHitDice ],
        autoResize: true,
    });
    
    const dieAvg = (d, n) => (Math.ceil((d - 1) / 2) + 1) * n;
    const hp = new Fraction(
        { 
            property: "hp",
            element: ui.hp.current
        }, 
        { 
            element: ui.hp.max,
            property: "maxHp", 
            getDefault: () => totalHitDice.value === null ? null : totalHitDice.value[0].d + stats.Constitution.mod.value * classAndLvl.characterLevel 
                + dieAvg(totalHitDice.value[0].d, totalHitDice.value[0].n - 1) + totalHitDice.value.slice(1).map(({d, n}) => dieAvg(d, n)).reduce((sum, v) => sum + v, 0),
            listenTo: [ stats.Constitution.mod, classAndLvl, totalHitDice ],
        }
    );
    
    // for (let display of [ac, speed, hp.numerDisplay, hp.denomDisplay, tempHp, hitDice, totalHitDice]) {
    //     display.addInvalidationListener((_, isValid) => {
    //         display.element.parentElement.classList[isValid ? "remove" : "add"]("invalid");
    //     });
    // }

    const otherProficiencies = [];
    for (let [prof, element] of Object.entries(ui.otherProficiencies)) {
        const display = new DataDisplay({
            element,
            dataObject: characterData.otherProficiencies,
            property: prof,
            allowNewlines: true,
        });
        otherProficiencies.push(display);
    }

    const attackText = new DataDisplay({
        element: ui.attacksText,
        property: "attacksText",
        allowNewlines: true,
    });

    const money = [];
    for (let [denom, uiElement] of Object.entries(ui.money)) {
        money.push(new DataDisplay({
            element: uiElement,
            dataObject: characterData.money,
            property: denom,
            dataFromString: util.unsignedParseInt,
            editable: Editable.ALWAYS,
        }));
    }

    const equipmentText = new DataDisplay({
        element: ui.equipmentText,
        property: "equipmentText",
        allowNewlines: true,
    });
    //#endregion

    //#region List Character Data
    class ListHook {
        constructor(dataObject, defaultItem, reactivityInitiator) {
            this.dataObject = dataObject;
            this.initiatorFilter = dataObject.length;
            this.defaultItem = defaultItem;
            this.reactivityInitiator = reactivityInitiator;
        }
    
        itemAdded(i, item, itemData) {
            if (itemData === null) {
                this.dataObject.push(itemData = this.defaultItem());
            }
            else if (this.initiatorFilter-- <= 0) { // !this.dataObject.includes(itemData)
                this.dataObject.splice(i, 0, itemData);
            }
    
            this.reactivityInitiator(item, itemData);
        }
    
        itemRemoved(i) {
            this.dataObject.splice(i, 1);
        }

        itemMoved(from, to) {
            this.dataObject.splice(to, 0, this.dataObject.splice(from, 1)[0]);
        }
    }
    
    ui.weapons.hooks = new ListHook(
        characterData.weapons, 
        () => ({ name: "Name", bonus: 0, damage: "0 type" }), 
        (item, dataObject) => {
            new DataDisplay({
                element: item.data.name,
                dataObject,
                property: "name",
            });
            new DataDisplay({
                element: item.data.bonus,
                dataObject,
                property: "bonus",
                dataFromString: util.betterParseInt,
                dataToString: util.signedIntToStr,
                listenTo: [stats.Strength.mod, stats.Dexterity.mod, proficiencyBonus],
            });
            new DataDisplay({
                element: item.data.damage,
                dataObject,
                property: "damage",
                listenTo: [stats.Strength.mod, stats.Dexterity.mod, proficiencyBonus],
            });
        }
    );
    
    ui.weapons.setInitialContent(characterData.weapons);

    ui.features.hooks = new ListHook(
        characterData.features,
        () => ({ name: "Name", text: "Description" }),
        ({ data: uiItem }, dataObject) => {
            new DataDisplay({
                element: uiItem.name,
                dataObject,
                property: "name",
            });
            new DataDisplay({
                element: uiItem.text,
                dataObject,
                property: "text",
                allowNewlines: true,
            });

            uiItem.checkbox.checked = "maxUses" in dataObject;

            function updateFeatureUses() {
                if (uiItem.checkbox.checked) {
                    if (!dataObject.maxUses) {
                        dataObject.currentUses = 1;
                        dataObject.maxUses = 1;
                    }
                    new Fraction({ dataObject: this.data, property: "currentUses" }, { dataObject: this.data, property: "maxUses" });
                }
                else {
                    delete dataObject.currentUses;
                    delete dataObject.maxUses;
                }
            }

            updateFeatureUses();

            uiItem.checkbox.addEventListener("change", () => updateFeatureUses());
        }
    );

    ui.features.setInitialContent(characterData.features);
    //#endregion

    //#region Death
    // currently characterChanged() is not run anywhere in this code

    // !!!!!!!!!!!!!!!!!!!!!!!!!!!!! currently ui buttons are not in editing.ui.special (because I got rid of that), so they will
    //                                  be useable if the character is unable even in view only mode. The only other special elements
    //                                  were the character controls.

    // editing.ui.special.push(...ui.deathSaves.success);
    // editing.ui.special.push(...ui.deathSaves.fail);
    const killButton = document.getElementById("kill");
    controlButtons.addButton(killButton, true, false);

    class DeathSaves {
        constructor(type) {
            this.type = type;
    
            this.checkboxes = ui.deathSaves[type];
    
            for (let i = 0; i < this.checkboxes.length; i++) {
                const checkbox = this.checkboxes[i];
                checkbox.addEventListener("click", () => {
                    if (characterData.lifeState !== "unstable") {
                        return;
                    }
    
                    let value = i + 1;//this.checkboxes.findLastIndex(box => box.checked) + 1;
                    if (value === characterData.deathSaves[type]) {
                        value--;
                    }
                    characterData.deathSaves[type] = value;

                    this.update();
                });
            }
    
            this.update();
        }
    
        /// Called on initialization and when death save checkbox is clicked. Updates the visual display of death saves
        /// (value is changed by caller) and enacts any changes that happen as a result of death saves.
        update() {
            for (let i = 0; i < characterData.deathSaves[this.type]; i++) {
                this.checkboxes[i].checked = true;
            }
            for (let i = characterData.deathSaves[this.type]; i < this.checkboxes.length; i++) {
                this.checkboxes[i].checked = false;
            }
            if (characterData.lifeState === "unstable") {
                if (this.type === "fail") {
                    if (characterData.deathSaves.fail === 3) {
                        die();
                        // currently trying to figure out if editing or controlButtons should control what happens to special
                        //  inputs during things like death and view only mode.
                        editing.stopEditingAndDisableAllNormal();
                        // controlButtons.
                    }
                    else {  
                        document.documentElement.dataset.failedDeathSaves = characterData.deathSaves.fail;
                    }
                }
                if (this.type === "success" && characterData.deathSaves.success === 3) {
                    this.lifeState = "stable";
                    document.body.classList.remove("unstable");
                    delete document.documentElement.dataset.failedDeathSaves;
                }
            }
        }
    }

    /// Called when a character becomes dead. Not called when a character is initialized as dead.
    function die() {
        characterData.lifeState = "dead"

        characterData.hp = 0;
        hp.numerDisplay.update();

        // old death deleted hit dice. I imagine that was meant to be death saves, but I am leaving a note just in case that was on purpose
    
        document.body.classList.add("death-animation");
        const animations = document.getElementById("death-overlay").getAnimations();
        animations[0].onfinish = () => {
            document.body.classList.remove("unstable");
            document.body.classList.add("dead");
        };
        animations[1].onfinish = () => {
            document.body.classList.remove("death-animation");
        }
    }
    //#endregion
}

// ^ Updated
// **************************************************************************************
// v Todo

//#region OldDeath
// // Death stuff is complicated and messy so I am going to comment it out for now and come back
throw "This is the old death code and isn't supposed to run";

// const newSpellSheetButton = document.getElementById("add-spell-sheet");
// editing.ui.editingModeInputs.push(newSpellSheetButton);

const deathSaveBoxes = Array.from(document.getElementById("death-saves").getElementsByTagName("input"));
editing.ui.special.push(...ui.deathSaves.success);
editing.ui.special.push(...ui.deathSaves.fail);
const killButton = document.getElementById("kill");
controlButtons.addButton(killButton, true, false);

function die() {
    if (!characterData.dead) {
        characterData.dead = true;

        delete characterData.hitDice;
        hitDice.update();

        document.body.classList.add("death-animation");
        const animations = document.getElementById("death-overlay").getAnimations();
        animations[0].onfinish = () => {
            document.body.classList.remove("unconscious");
            document.body.classList.add("dead");
        };
        animations[1].onfinish = () => {
            document.body.classList.remove("death-animation");
        }
    }
    else {
        document.body.classList.add("dead");
    }

    characterData.hp = 0;
    hp.numerDisplay.update();
    editing.stopEditing();

    editing.stopAndDisableEditing();

    for (let element of controlButtons.getList(controlButtons.enabledWhileDead, true)) {
        element.disabled = false;
    }
}

function revive() {
    characterData.dead = false;
    document.body.classList.remove("dead");

    characterData.hp = 1;
    hp.numerDisplay.update();
    editing.characterChanged();

    for (let element of editing.ui.alwaysEditing) {
        element.contentEditable = contentEditableValue;
    }
    for (let element of [...editing.ui.alwaysEditingInputs, ...controlButtons.all]) {
        element.disabled = false;
    }
}

const reviveButton = document.getElementById("revive");
reviveButton.addEventListener("click", revive);
controlButtons.addButton(reviveButton, true, true);
killButton.addEventListener("click", die);

function updateConsciousness() {
    const unconscious = hp.numerDisplay.value === 0;
    for (let checkbox of deathSaveBoxes) {
        checkbox.disabled = !unconscious;
        if (!unconscious) {
            checkbox.checked = false;
        }
    }

    if (unconscious) {
        if (!("deathSaves" in characterData)) {
            characterData.deathSaves = { success: 0, fail: 0 };
            editing.characterChanged();
        }
        document.documentElement.dataset.failedDeathSaves = characterData.deathSaves.fail;
    }
    else {
        if ("deathSaves" in characterData) {
            delete characterData.deathSaves;
            editing.characterChanged();
        }
        delete document.documentElement.dataset.failedDeathSaves
    }

    document.body.classList[unconscious && characterData.deathSaves?.success !== 3 && !characterData.dead 
        ? "add" : "remove"]("unconscious");
};
hp.numerDisplay.addChangeListener(updateConsciousness);
updateConsciousness();

class DeathSaves {
    constructor(type) {
        this.type = type;

        this.checkboxes = Array.from(document.getElementById(`ds-${this.type}-counter`).getElementsByTagName("input"));

        for (let i = 0; i < this.checkboxes.length; i++) {
            const checkbox = this.checkboxes[i];
            checkbox.addEventListener("click", () => {
                if (characterData.lifeState !== "unstable") {
                    return;
                }

                let value = i + 1;//this.checkboxes.findLastIndex(box => box.checked) + 1;
                if (value === characterData.deathSaves[type]) {
                    value--;
                }
                characterData.deathSaves[type] = value;
                editing.characterChanged();
                this.update();
            });
        }

        this.update();
    }

    update() {
        for (let i = 0; i < characterData.deathSaves[this.type]; i++) {
            this.checkboxes[i].boolValue = true;
        }
        for (let i = characterData.deathSaves[this.type]; i < this.checkboxes.length; i++) {
            this.checkboxes[i].boolValue = false;
        }
        if (this.type === "fail") {
            if (characterData.deathSaves.fail === 3) {
                die();
            }
            else {  
                document.documentElement.dataset.failedDeathSaves = characterData.deathSaves.fail;
            }
        }
        if (this.type === "success") {
            updateConsciousness();
        }
    }
}


const successfulDeathSaves = new DeathSaves("success");
const failedDeathSaves = new DeathSaves("fail");
if (characterData.dead && characterData.deathSaves?.fail !== 3) {
    die();
}
//#endregion

// #region Spellcasting
// class Spell {
//     static counter = 0;

//     constructor(castingClass, level, spellNum) {
//         const checkboxName = "spellPreparedCheckbox" + Spell.counter++;
//         const block = this.block = <div>
//             <label for={checkboxName} class="spell-entry">
//                 <input id={checkboxName} type="checkbox" name={`level-${level}-spells`} class="spellPrepared" disabled="true"/>
//                 <div class="customCheckbox"></div>
//                 <div class="spell-name-container">
//                     <span class="spell-name"></span>
//                 </div>
//                 <div class="spell-phantom" contentEditable="false">.</div>
//             </label>
//         </div>

//         const dataObject = castingClass.levels[level].spells[spellNum];

//         this.name = new DataDisplay({
//             element: block.getElementsByClassName("spell-name")[0],
//             dataObject,
//             property: "name",
//         });


//         if (level > 0) {
//             const checkbox = block.getElementsByClassName("spellPrepared")[0];
//             editing.ui.editingModeInputs.push(checkbox);

//             checkbox.checked = dataObject.prepared;

//             checkbox.addEventListener("input", () => {
//                 dataObject.prepared = checkbox.checked;
//                 editing.characterChanged();
//             });
//         }
//     }
// }

// class SpellLevel {
//     constructor(dataObject, level) {
//         const block = this.block = <div class={`spell-level ${level ? "" : "cantrips"}`}>
//             <div class="spell-level-title">
//                 <div class="spell-level-label-container">
//                     <div class="spell-level-label">{level}</div>
//                 </div>
//                 <div class="slots-total-container">
//                     <div class="slots-total" data-denom></div>
//                 </div>
//                 <div class="slots-expended-outer-container">   
//                     <div class="slots-expended-inner-container">
//                         <div class="slots-expended" data-numer>{level ? "" : "Cantrips"}</div>
//                     </div>
//                 </div>
//             </div>
//             <div class="spell-list"></div>
//         </div>

//         const levelObj = dataObject.levels[level];

//         if (level > 0) {
//             // new Fraction(
//             //     block.getElementsByClassName("spell-level-title")[0], 
//             //     { dataObject: characterData.spellSlots[level], property: "expended", getDefault: () => 0/*, listenTo: nHub*/ }, 
//             //     { dataObject: characterData.spellSlots[level], property: "total", validate: n => n >= 0/*, listenTo: dHub*/ }
//             // );
//             SpellLevel.getSlotsSpoke(level, block.getElementsByClassName("spell-level-title")[0]);
//         }

//         for (let spell = 0; spell < levelObj.spells.length; spell++) {
//             const spellObj = new Spell(dataObject, level, spell);
//             block.getElementsByClassName("spell-list")[0].appendChild(spellObj.block);
//         }
//     }

//     static hubs = [];

//     static getSlotsSpoke(level, element) {
//         let nHub, dHub;
//         if (this.hubs[level]) {
//             nHub = [this.hubs[level].numerDisplay];
//             dHub = [this.hubs[level].denomDisplay];
//         }
//         else {
//             nHub = dHub = [];
//         }

//         const slots = new Fraction(
//             element, 
//             { dataObject: characterData.spellSlots[level], property: "expended", getDefault: () => 0, listenTo: nHub }, 
//             { dataObject: characterData.spellSlots[level], property: "total", validate: n => n >= 0, listenTo: dHub }
//         );
//         if (this.hubs[level]) {
//             this.hubs[level].numerDisplay.listenTo(slots.numerDisplay);
//             this.hubs[level].denomDisplay.listenTo(slots.denomDisplay);
//         }
//         this.hubs[level] ??= slots;
//         return slots;
//     }
// }

// class SpellSheet {
//     constructor(i) {
//         const block = this.block = <div class="page spell-page">
//             <header class="page-header">
//                 <button class="spellsheet-delete" type="button">
//                     <img src="/static/img/trash.png"/>
//                 </button>
//                 <div class="left-header-banner">
//                     <div class="header-banner-back"></div>
//                 </div>
//                 <div class="header-labeled-container">
//                     <div class="header-large-value-box">
//                         <div class="header-large-value-container">
//                             <div class="spellcasting-class-value header-large-value"></div>
//                         </div>
//                     </div>
//                     <div class="header-label header-large-label">Spellcasting Class</div>
//                 </div>
//                 <div class="header-other spellcasting-header-other">
//                     <div>
//                         <div class="header-other-contents spellcasting-header-other-contents">
//                             <div class="spellcasting-header-value">
//                                 <div class="spellcasting-ability"></div>
//                             </div>
//                             <div class="spellcasting-header-value">
//                                 <div class="spell-save-dc"></div>
//                             </div>
//                             <div class="spellcasting-header-value">
//                                 <div class="spell-atk-bonus"></div>
//                             </div>
//                             <div class="header-label">Spellcasting Ability</div>
//                             <div class="header-label">Spell Save DC</div>
//                             <div class="header-label">Spell Attack Bonus</div>
//                         </div>
//                     </div>
//                 </div>
//                 <div class="right-header-banner"></div>
//             </header>
//             <div class="spell-columns">
//                 <div class="spell-column"></div>
//                 <div class="spell-column"></div>
//                 <div class="spell-column"></div>
//             </div>
//         </div>

//         const dataObject = characterData.spellcasting[i];

//         new DataDisplay({
//             element: block.getElementsByClassName("spellcasting-class-value")[0],
//             property: "class",
//             dataObject,
//         });

//         const ability = new DataDisplay({
//             element: block.getElementsByClassName("spellcasting-ability")[0],
//             property: "ability",
//             dataObject: dataObject,
//             dataFromString: v => {
//                 if (!v.length) {
//                     throw Error("Empty spellcasting stat");
//                 }

//                 v = v.charAt(0).toUpperCase() + v.substring(1).toLowerCase();

//                 let j = statNames.indexOf(v);
//                 if (j !== -1) {
//                     return v;
//                 }
                
//                 j = statNames.map(v => v.substring(0, 3)).indexOf(v);
//                 if (j !== -1) {
//                     return statNames[j];
//                 }
//                 else {
//                     throw Error(v + " is not a stat");
//                 }
//             },
//             dataToString: v => {
//                 return v.substring(0, 3).toUpperCase();
//             }
//         });

//         new DataDisplay({
//             element: block.getElementsByClassName("spell-save-dc")[0],
//             getDefault: () => 8 + stats[ability.value].mod.value + proficiencyBonus.value,
//             listenTo: [ability, ...Object.values(stats).map(s => s.mod), proficiencyBonus],
//             editable: Editable.NEVER,
//         });

//         new DataDisplay({
//             element: block.getElementsByClassName("spell-atk-bonus")[0],
//             getDefault: () => stats[ability.value].mod.value + proficiencyBonus.value,
//             listenTo: [ability, ...Object.values(stats).map(s => s.mod), proficiencyBonus],
//             editable: Editable.NEVER,
//             dataToString: util.signedIntToStr,
//         });

//         const delPage = block.getElementsByClassName("spellsheet-delete")[0];
//         editing.ui.editingModeInputs.push(delPage);
//         delPage.addEventListener("click", () => {
//             characterData.spellcasting.splice(characterData.spellcasting.indexOf(dataObject), 1);
//             block.remove();
//         });

//         for (let level = 0; level <= 9; level++) {
//             const levelData = new SpellLevel(dataObject, level);
            
//             const column = level <= 2 ? 0 : level <= 5 ? 1 : 2
//             block.getElementsByClassName("spell-columns")[0].children[column].appendChild(levelData.block);
//         }
//     }

//     static spellsPerLevel = [9, 13, 13, 13, 13, 9, 9, 9, 7, 7];
//     static blank() {
//         let r = {
//             class: "",
//             ability: "Intelligence",
//             levels: [],
//         };
//         for (let level = 0; level <= 9; level++) {
//             const o = r.levels[level] = { spells: [] };
//             // if (level > 0) {
//             //     o.spellSlots = { total: 0, expended: 0 };
//             // }
//             for (let spell = 0; spell < this.spellsPerLevel[level]; spell++) {
//                 o.spells.push({ name: "", prepared: false });
//             }
//         }
//         return r;
//     }
// }

// for (let i = 0; i < characterData.spellcasting.length; i++) {
//     const sheet = new SpellSheet(i);
//     document.getElementsByTagName("main")[0].appendChild(sheet.block);
// }

// newSpellSheetButton.addEventListener("click", () => {
//     const sheet = new SpellSheet(characterData.spellcasting.push(SpellSheet.blank()) - 1);
//     document.getElementsByTagName("main")[0].appendChild(sheet.block);
// });
// #endregion