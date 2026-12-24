<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_games')) {
            Schema::create('private_chat_games', function (Blueprint $table) {
                $table->id();
                $table->string('game_type', 32)->nullable();
                $table->string('status', 20)->default('idle');
                $table->string('host_role', 20)->nullable();
                $table->string('turn_role', 20)->nullable();
                $table->string('winner_role', 20)->nullable();
                $table->longText('state_json')->nullable();
                $table->text('scores_json')->nullable();
                $table->unsignedBigInteger('version')->default(1);
                $table->string('last_action_label', 255)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_games');
    }
};
