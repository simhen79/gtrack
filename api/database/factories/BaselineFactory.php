<?php

namespace Database\Factories;

use App\Models\Baseline;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Baseline>
 */
class BaselineFactory extends Factory
{
    public function definition(): array
    {
        return ['name' => fake()->unique()->randomElement(['Scratch', 'Plus 2', '2', '8', '12', '18', '30', '36'])];
    }
}
