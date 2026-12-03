## ADDED Requirements

### Requirement: Keypad calculator
The amount keypad SHALL support +, −, × and ÷ with the usual precedence. It SHALL show the expression and the live result. The operand after × or ÷ SHALL be a whole quantity. Results SHALL be computed in integer minor units, rounding quotients half away from zero to the minor unit. Division by zero SHALL leave the left side unchanged. A transaction SHALL only be saved with a result above zero.

#### Scenario: Split and add
- **WHEN** the user types 12.50 + 8.30 × 2
- **THEN** the amount shows $29.10 and Continue uses $29.10

#### Scenario: Divide a bill
- **WHEN** the user types 20.00 ÷ 3
- **THEN** the amount is $6.67
