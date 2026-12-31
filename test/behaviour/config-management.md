# Config Management

| User action (README.md line) | Given                                | When the person      | Then                                          |
| ---------------------------- | ------------------------------------ | -------------------- | --------------------------------------------- |
| Export Configuration (138)   | current settings                     | exports the settings | a JSON file of the current settings downloads |
| Import Configuration (139)   | a JSON file with settings            | loads the settings   | the settings are loaded                       |
| Reset Configuration (140)    | settings changed from their defaults | resets the settings  | all settings return to their default values   |
